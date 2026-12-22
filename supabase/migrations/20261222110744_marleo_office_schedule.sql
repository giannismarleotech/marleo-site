select cron.schedule('marleo-office-status-tick','* * * * *','select public.marleo_office_tick()');
