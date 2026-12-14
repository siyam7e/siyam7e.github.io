-- ব্যাকআপের প্রতিটি টেবিলের ছাপ (backup_roundtrip.sh দুই ডাটাবেস মেলাতে ব্যবহার করে)
create function pg_temp.h(t text) returns text language plpgsql as $f$
declare r text;
begin
  execute format('select md5(coalesce(string_agg(to_jsonb(x)::text, %L order by to_jsonb(x)::text), %L)) from %s x', ',', '', t) into r;
  return r;
end $f$;
select string_agg(x || '=' || pg_temp.h(x), E'\n' order by x) from jsonb_array_elements_text(srv_backup_dump()->'order') x;
