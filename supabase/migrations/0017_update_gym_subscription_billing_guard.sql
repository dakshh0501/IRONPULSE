-- ============================================================================
-- 0017_update_gym_subscription_billing_guard.sql
-- ----------------------------------------------------------------------------
-- HARDENING: make update_gym_subscription server-authoritative for billing
-- state. Closes the billing-bypass hole reported after the Step 0018 audit:
--
-- The 0016 version validated plan+amount ONLY when BOTH keys were present,
-- then performed an ARBITRARY jsonb merge. An authenticated gym_admin /
-- gym_owner (own gym) could therefore POST /rest/v1/rpc/update_gym_subscription
-- directly with payloads that skip validation entirely:
--
--   {"paymentStatus":"paid"}
--   {"status":"active","paymentStatus":"paid"}
--   {"paymentStatus":"paid","amount":0}
--
-- ...manufacturing a PAID subscription state without any fulfilled payment.
--
-- Fix (non-super actors = gym_admin / gym_owner on their OWN gym):
--   B1. Payment-evidence keys ('lastPaymentId', 'lastTransactionId') are
--       stripped from the merge. They are owned exclusively by fulfill_payment
--       (service_role). Stripped - not rejected - because legitimate client
--       lifecycle flows (renewSubscription trial path) send '' placeholders.
--   B2. 'paymentStatus' is DERIVED by the server, never trusted from the
--       client. A non-super payload may carry it ONLY when the same payload
--       carries a plan identifier + an amount whose authoritative
--       plan_pricing price is 0 (Trial - free by definition); the server then
--       FORCES the stored value to 'paid'. Every other occurrence raises.
--
-- Preserved behavior:
--   - super_admin: unrestricted merge (approval initFields, drawer
--     activate/renew/trial legitimately write paid state).
--   - suspend / expire / extend / reactivate / downgrade and Rs0-Trial
--     lifecycle actions keep working unchanged.
--   - 0016 authz (super anywhere; gym_admin/gym_owner own gym only) and the
--     0016 plan_pricing plan+amount validation are byte-preserved.
--   - fulfill_payment is untouched (it writes gyms.subscription directly in
--     its own service_role transaction and does NOT route through this RPC),
--     so Cashfree/PhonePe fulfillment and its exactly-once guarantee are
--     unaffected. Paid upgrades/renewals finalize ONLY through fulfillment.
-- Signature unchanged - no client call-site changes.
-- ============================================================================

create or replace function public.update_gym_subscription(p_gym_id text, p_updates jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_uid  uuid := auth.uid();
  actor_role text;
  actor_gym  text;
  v_plan     text;
  v_alias    text;
  v_expected integer;
  v_super    boolean;
  v_updates  jsonb := coalesce(p_updates, '{}'::jsonb);
begin
  select role, gym_id into actor_role, actor_gym
    from public.profiles where id = actor_uid;

  v_super := is_super_admin(actor_uid);

  if not (v_super
      or (actor_role in ('gym_admin','gym_owner') and p_gym_id = actor_gym)) then
    raise exception 'update_gym_subscription: not authorized';
  end if;

  -- ------------------------------------------------------------------------
  -- 0017 BILLING GUARD (non-super actors only)
  -- ------------------------------------------------------------------------
  if not v_super then
    -- B1. Payment evidence is server-owned (fulfillment writes it). Strip
    -- client-supplied copies; legit flows send empty-string placeholders.
    v_updates := v_updates - 'lastPaymentId' - 'lastTransactionId';

    -- B2. paymentStatus is derived, never trusted. Allowed ONLY for a fully
    -- priced FREE plan (pricing 0); the server forces the stored value.
    if v_updates ? 'paymentStatus' then
      v_plan := lower(coalesce(v_updates->>'planType', v_updates->>'planId', v_updates->>'plan', ''));
      if v_plan <> '' and v_updates ? 'amount' then
        v_alias := case v_plan
          when 'monthly'    then 'standard'
          when 'yearly'     then 'annual'
          when 'pro'        then 'premium'
          when 'enterprise' then 'lifetime'
          else v_plan
        end;
        select amount_paise into v_expected from public.plan_pricing where plan = v_alias;
        if v_expected = 0 then
          v_updates := jsonb_set(v_updates, '{paymentStatus}', to_jsonb('paid'::text));
        else
          raise exception 'update_gym_subscription: paymentStatus is server-managed (paid state requires a fulfilled payment)';
        end if;
      else
        raise exception 'update_gym_subscription: paymentStatus is server-managed (paid state requires a fulfilled payment)';
      end if;
    end if;
  end if;

  -- ------------------------------------------------------------------------
  -- Server-side plan validation against the authoritative pricing table.
  -- Only enforced when BOTH a plan identifier and an amount are present
  -- (suspend/expire/extend carry neither; reactivate carries planType only).
  -- [unchanged from 0016]
  -- ------------------------------------------------------------------------
  v_plan := lower(coalesce(v_updates->>'planType', v_updates->>'planId', v_updates->>'plan', ''));
  if v_plan <> '' and v_updates ? 'amount' then
    v_alias := case v_plan
      when 'monthly'    then 'standard'
      when 'yearly'     then 'annual'
      when 'pro'        then 'premium'
      when 'enterprise' then 'lifetime'
      else v_plan
    end;
    select amount_paise into v_expected from public.plan_pricing where plan = v_alias;
    if v_expected is null then
      raise exception 'update_gym_subscription: unknown plan "%"', v_plan;
    end if;
    -- Accept paise (100) or rupee-legacy (1) forms of the authoritative price.
    if (v_updates->>'amount')::numeric <> v_expected
       and (v_updates->>'amount')::numeric * 100 <> v_expected then
      raise exception 'update_gym_subscription: amount % does not match plan % pricing %',
        v_updates->>'amount', v_alias, v_expected;
    end if;
  end if;

  update public.gyms
     set subscription = coalesce(subscription, '{}'::jsonb) || v_updates
   where id = p_gym_id;
  if not found then
    raise exception 'update_gym_subscription: gym % not found', p_gym_id;
  end if;
end;
$$;

revoke all on function public.update_gym_subscription(text, jsonb) from anon;
grant execute on function public.update_gym_subscription(text, jsonb) to authenticated;
