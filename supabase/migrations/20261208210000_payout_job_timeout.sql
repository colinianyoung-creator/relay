-- pg_net gives up after 5 seconds by default, which is shorter than
-- auto-release-transfers takes to answer, so its replies (and any errors)
-- were never recorded. Scheduling under the same name replaces the job; the
-- only change is timeout_milliseconds.
select
  cron.schedule(
    'auto-release-transfers',
    '0 * * * *',
    $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'auto_release_function_url'),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
    $$
  );
