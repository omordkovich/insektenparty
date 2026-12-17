-- "Schriften & Farben": sizes were s/m/l/xl, now px per row (lib/event-style.ts
-- SIZE_OPTIONS). Old values map to the nearest px option; "m" was the default.
update events
set style = (style - 'headingSize' - 'bodySize' - 'detailsSize') || jsonb_strip_nulls(jsonb_build_object(
  'headingSize', case style->>'headingSize' when 's' then 64 when 'l' then 80 when 'xl' then 96 end,
  'bodySize', case style->>'bodySize' when 's' then 18 when 'l' then 22 when 'xl' then 26 end,
  'detailsSize', case style->>'detailsSize' when 's' then 13 when 'l' then 16 when 'xl' then 18 end
))
where style->>'headingSize' in ('s', 'm', 'l', 'xl')
   or style->>'bodySize' in ('s', 'm', 'l', 'xl')
   or style->>'detailsSize' in ('s', 'm', 'l', 'xl');
