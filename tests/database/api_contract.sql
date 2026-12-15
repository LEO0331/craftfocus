-- These signatures are the application-facing contract, not a schema snapshot.
do $$ begin
  assert to_regprocedure('public.start_focus_session(integer,public.focus_mode)') is not null;
  assert to_regprocedure('public.award_seeds_for_session(uuid,text)') is not null;
  assert to_regprocedure('public.claim_official_inventory_item_v2(text)') is not null;
  assert not has_function_privilege('authenticated','public.award_seeds_for_session(integer,text,public.focus_mode)','EXECUTE');
end $$;
