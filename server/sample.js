import { db } from './db.js';
import { newId, toISO } from './util.js';

const SETS = {
  uk: {
    props: [
      ['Квартира на Центральній', 'Центральна 14, кв. 7'],
      ['Студія біля метро', 'Вокзальна 3, кв. 21'],
      ['Будинок із садом', 'Лугова 9'],
    ],
    tenants: ['Олена Коваленко', 'Андрій Мельник'],
  },
  cs: {
    props: [
      ['Byt v centru', 'Hlavní 14, byt 7'],
      ['Garsonka u metra', 'Nádražní 3, byt 21'],
      ['Dům se zahradou', 'Luční 9'],
    ],
    tenants: ['Jana Nováková', 'Petr Svoboda'],
  },
  en: {
    props: [
      ['Central apartment', '14 Main St, Apt 7'],
      ['Studio near the metro', '3 Station Rd, Apt 21'],
      ['House with a garden', '9 Meadow Lane'],
    ],
    tenants: ['Emma Carter', 'Daniel Brooks'],
  },
};

// Rough rent scale so the example numbers look natural in each currency.
const SCALE = { EUR: 1, USD: 1, PLN: 4, CZK: 25, UAH: 40 };

export function createSample(user) {
  const lang = SETS[user.language] ? user.language : 'en';
  const set = SETS[lang];
  const k = SCALE[user.currency] || 1;
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = (monthOffset, day) => toISO(new Date(y, m + monthOffset, day));

  const insertProperty = db.prepare(
    'INSERT INTO properties (id,user_id,name,address,type,rooms,area,rent) VALUES (?,?,?,?,?,?,?,?)',
  );
  const insertTenant = db.prepare(
    'INSERT INTO tenants (id,user_id,property_id,name,phone,email,language,lease_start,lease_end,deposit,pay_day) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
  );
  const insertPayment = db.prepare(
    'INSERT INTO payments (id,user_id,tenant_id,property_id,month,amount,due_date,paid_date) VALUES (?,?,?,?,?,?,?,?)',
  );

  db.transaction(() => {
    const specs = [
      { type: 'apartment', rooms: 2, area: 54, rent: 650 * k },
      { type: 'studio', rooms: 1, area: 28, rent: 420 * k },
      { type: 'house', rooms: 4, area: 120, rent: 1100 * k },
    ];
    const propIds = specs.map((s, i) => {
      const id = newId();
      insertProperty.run(id, user.id, set.props[i][0], set.props[i][1], s.type, s.rooms, s.area, s.rent);
      return id;
    });

    const tenants = [
      { name: set.tenants[0], phone: '+420 777 123 456', email: 'tenant1@example.com', prop: 0, start: d(-8, 1), end: d(2, 28), payDay: 5, deposit: 650 * k, paidLastMonth: true },
      { name: set.tenants[1], phone: '+420 777 654 321', email: 'tenant2@example.com', prop: 1, start: d(-14, 1), end: d(10, 10), payDay: 10, deposit: 420 * k, paidLastMonth: false },
    ];

    for (const t of tenants) {
      const tid = newId();
      insertTenant.run(tid, user.id, propIds[t.prop], t.name, t.phone, t.email, lang, t.start, t.end, t.deposit, t.payDay);
      for (let off = -3; off <= 0; off++) {
        const due = d(off, t.payDay);
        const month = due.slice(0, 7);
        let paid = null;
        if (off < -1) paid = due;
        if (off === -1 && t.paidLastMonth) paid = d(off, t.payDay + 2);
        insertPayment.run(newId(), user.id, tid, propIds[t.prop], month, specs[t.prop].rent, due, paid);
      }
    }
  })();
}
