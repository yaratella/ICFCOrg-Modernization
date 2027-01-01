exports.handler = async function (event) {
  const { from_date, to_date } = event.queryStringParameters || {};
  const targetDate =
    from_date ||
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver' }).format(new Date());
  const [year, month] = targetDate.split('-');
  const monthStart = `${year}-${month}-01`;

  const host = ['timing', 'athanplus', 'com'].join('.');
  const target = new URL('https://' + host);
  target.pathname = ['masjid', 'widgets', 'monthly'].join('/');
  target.searchParams.set('theme', '1');
  target.searchParams.set('masjid_id', 'OA8nrVKp');
  target.searchParams.set('date', monthStart);

  try {
    const res = await fetch(target.toString(), {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) throw new Error(`Upstream HTTP ${res.status}`);
    const html = await res.text();

    const strip = s => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map(m =>
      [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c => strip(c[1]))
    );

    const startRows = [];
    for (const cells of rows) {
      const dayMatch = cells.find(c => /^\d{1,2}$/.test(c));
      const times = cells.filter(c => /^\d{1,2}:\d{2}/.test(c));
      if (!dayMatch || times.length < 6) continue;
      const zuhrPeriod = times[2].startsWith('11:') ? 'AM' : 'PM';
      startRows.push({
        date: `${year}-${month}-${dayMatch.padStart(2, '0')}`,
        fajr: `${times[0]} AM`,
        sunrise: `${times[1]} AM`,
        zuhr: `${times[2]} ${zuhrPeriod}`,
        asr: `${times[3]} PM`,
        maghrib: `${times[4]} PM`,
        isha: `${times[5]} PM`,
      });
    }

    // Iqamah rows look like "JAN, 01 6:27 12:19 2:41 Sunset 7:00". Reading the
    // page text means it still works if the table markup or heading changes.
    const text = strip(html.replace(/&nbsp;/g, ' '));
    const time = String.raw`(\d{1,2}:\d{2})(?:\s*[AP]M)?`;
    const iqamahPattern = new RegExp(
      String.raw`\b[A-Z]{3,9},\s*(\d{1,2})\s+${time}\s+${time}\s+${time}\s+(Sunset|\d{1,2}:\d{2}(?:\s*PM)?)\s+${time}`,
      'gi'
    );
    // Jumu'ah times sit under their own heading; fall back to the usual ones
    const jummah = text.match(/JUMU.{0,8}?AH\D{0,20}?(\d{1,2}:\d{2}\s*[AP]M)\s+(\d{1,2}:\d{2}\s*[AP]M)/i);

    const iqamahRows = [...text.matchAll(iqamahPattern)].map(([, day, fajr, zuhr, asr, maghrib, isha]) => {
      const date = `${year}-${month}-${day.padStart(2, '0')}`;
      const sunset = startRows.find(r => r.date === date)?.maghrib || '';
      return {
        date,
        fajr: `${fajr} AM`,
        zuhr: `${zuhr} PM`,
        asr: `${asr} PM`,
        maghrib: /sunset/i.test(maghrib) ? sunset : `${parseInt(maghrib, 10)}:${maghrib.split(':')[1].slice(0, 2)} PM`,
        isha: `${isha} PM`,
        jummah1: jummah?.[1] || '12:10 PM',
        jummah2: jummah?.[2] || '1:10 PM',
      };
    });

    const filterRange = list =>
      list.filter(r => (!from_date || r.date >= from_date) && (!to_date || r.date <= to_date));

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: {
          salah: filterRange(startRows),
          iqamah: filterRange(iqamahRows),
        },
        _debug: { fetchedUrl: target.toString(), totalRows: rows.length },
      }),
    };
  } catch (err) {
    console.error('Prayer fetch error:', err);
    return {
      statusCode: 502,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: err.message }),
    };
  }
};
