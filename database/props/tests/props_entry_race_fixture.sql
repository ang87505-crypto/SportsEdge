\set ON_ERROR_STOP on
-- Disposable PostgreSQL only (NBA-T11): funds and daily-limit refusals plus a two-session entry race.
-- Synthetic TEST accounts and lines; run against a fresh database built from props_v1.sql.
CREATE OR REPLACE FUNCTION public.props_now() RETURNS timestamptz
LANGUAGE sql VOLATILE SET search_path=pg_catalog AS $$
 SELECT coalesce(nullif(current_setting('props_test.now',true),'')::timestamptz,clock_timestamp())
$$;
GRANT EXECUTE ON FUNCTION public.props_now() TO service_role;
ALTER ROLE service_role BYPASSRLS;
CREATE SCHEMA props_test;
GRANT USAGE,CREATE ON SCHEMA props_test TO service_role;
CREATE FUNCTION props_test.at(ts text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN PERFORM set_config('props_test.now',ts,false); END $$;
CREATE FUNCTION props_test.raises(stmt text,pattern text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 BEGIN EXECUTE stmt;
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM !~ pattern THEN RAISE EXCEPTION 'WRONG_ERROR [%] wanted [%]',SQLERRM,pattern; END IF;
  RETURN;
 END;
 RAISE EXCEPTION 'EXPECTED_ERROR [%]',pattern;
END $$;
CREATE FUNCTION props_test.eq(got text,want text,what text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF got IS DISTINCT FROM want THEN RAISE EXCEPTION 'MISMATCH % got [%] want [%]',what,got,want; END IF; END $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA props_test TO service_role;
-- Test accounts (superuser, synthetic): one entry's funds; one entry per day.
INSERT INTO public.props_accounts(slug,platform,selection_version,initial_cents,stake_cents,max_entries_per_day,picks_per_entry)
 VALUES('props-racefunds-v1','prizepicks','props-select-v1',500,500,10,2),('props-racedaily-v1','prizepicks','props-select-v1',50000,500,1,2);

SET ROLE service_role;
SELECT props_test.at('2026-11-07T20:00:00Z');
SELECT public.props_set_control('RUNNING','race test','owner-test');
SELECT props_test.eq(public.props_begin_run('collect','race-2026-11-07T20','gha:race',NULL,600)->>'outcome','STARTED','run');
SELECT id AS run FROM public.props_runs WHERE slot_key='race-2026-11-07T20' \gset
INSERT INTO public.props_raw_responses(run_id,source,endpoint,external_id,http_status,received_at,content_sha256,body)
 VALUES(:run,'the_odds_api','event_odds','evtRACE00000',200,'2026-11-07T20:00:30Z',repeat('b',64),'{}');
SELECT id AS raw FROM public.props_raw_responses LIMIT 1 \gset
SELECT props_test.at('2026-11-07T20:01:00Z');  -- after the raw response's receipt, as in props_v1_test
-- Eight independent lines: distinct games and players, all PrizePicks, locking tomorrow.
CREATE TABLE props_test.race_picks(n int PRIMARY KEY,pick bigint NOT NULL);
GRANT ALL ON props_test.race_picks TO service_role;
DO $$
DECLARE i int; o bigint; p bigint; r bigint;
BEGIN
 SELECT id INTO r FROM public.props_runs WHERE slot_key='race-2026-11-07T20';
 FOR i IN 1..8 LOOP
  INSERT INTO public.props_observations(run_id,raw_response_id,provider,platform,bookmaker_key,provider_event_id,home_team,away_team,
   commence_time,lock_at,player_name,stat,market_key,period,line,over_price,under_price,provider_last_update,ingested_at,
   normalizer_version,response_sha256,source_fields)
  VALUES(r,(SELECT id FROM public.props_raw_responses LIMIT 1),'the_odds_api','prizepicks','prizepicks','evtRACE0000'||i,'Race Home '||i,'Race Away '||i,
   '2026-11-08T02:00:00Z','2026-11-08T02:00:00Z','Race Player '||i,'points','player_points','full_game',10.5,-137,-137,
   '2026-11-07T19:30:00Z','2026-11-07T20:00:30Z','props-normalize-v1',repeat('b',64),'{}') RETURNING id INTO o;
  INSERT INTO public.props_predictions(observation_id,run_id,model_version,status,reason,athlete_id,p_more,p_less,p_tie,mean,data_cutoff,inputs)
   VALUES(o,r,'props-nb-minutes-rate-v1','scored','ok',i::text,0.65,0.35,0,12,'2026-11-07T12:00:00Z','{}') RETURNING id INTO p;
  INSERT INTO public.props_picks(prediction_id,run_id,selection_version,status,side,reason)
   VALUES(p,r,'props-select-v1','recorded','more','edge');
  INSERT INTO props_test.race_picks VALUES(i,(SELECT id FROM public.props_picks WHERE prediction_id=p));
 END LOOP;
END $$;
SELECT pick AS k1 FROM props_test.race_picks WHERE n=1 \gset
SELECT pick AS k2 FROM props_test.race_picks WHERE n=2 \gset
SELECT pick AS k3 FROM props_test.race_picks WHERE n=3 \gset
SELECT pick AS k4 FROM props_test.race_picks WHERE n=4 \gset
SELECT id AS daily FROM public.props_accounts WHERE slug='props-racedaily-v1' \gset
-- Daily limit: the second entry of the (America/New_York) day is refused, whatever the funds.
SELECT props_test.eq(public.props_record_entry(:daily,:run,ARRAY[:k1,:k2]::bigint[],'power','pp-standard-v1')->>'outcome','RECORDED','daily first');
SELECT props_test.raises(format('SELECT public.props_record_entry(%s,%s,ARRAY[%s,%s]::bigint[],%L,%L)',:daily,:run,:k3,:k4,'power','pp-standard-v1'),'PROPS_ENTRY_DAILY_LIMIT');
SELECT props_test.eq((SELECT count(*)::text FROM public.props_entries WHERE account_id=:daily),'1','daily count');
\echo PROPS_ENTRY_DAILY_LIMIT_SQL_TESTS_PASS
