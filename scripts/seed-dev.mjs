#!/usr/bin/env node
// LOCAL DEVELOPMENT ONLY. Seeds clearly fictional "Demo …" apps (reserved example.com
// domains) so the UI can be explored before real, verified profiles exist.
// Refuses to run against anything but a local database. Never use in production.
//
//   DATABASE_URL=postgres://postgres:postgres@localhost:5432/appvoyager_dev node scripts/seed-dev.mjs
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url || !/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) {
  console.error('seed-dev only runs against a local DATABASE_URL.');
  process.exit(1);
}

const DEMO = [
  {
    name: 'Demo Splitter',
    category: 'finance',
    featured: true,
    tagline: 'Share bills with friends without the awkward maths',
    short: 'Keeps a running tab of shared costs in a group and shows who owes whom.',
    what: 'You add expenses as they happen (rent, groceries, a taxi) and say who was involved. The app keeps a running balance for everyone in the group and suggests the fewest payments needed to settle up.',
    problem:
      'When flatmates or friends share costs, it is easy to lose track of who paid for what. Small amounts add up, and asking for money back feels awkward.',
    helps:
      'Nobody has to keep a spreadsheet or remember old receipts. Everyone can see the same balance, so settling up becomes a quick, neutral conversation.',
    audience: ['Students', 'Travellers', 'Everyday users'],
    examples: [
      'Four flatmates log rent, utilities and shared groceries, then settle up once a month.',
      'Friends on a weekend trip add fuel, food and tickets as they go and see the final split on the drive home.',
      'A couple tracks shared household costs without merging their bank accounts.',
    ],
    features: [
      [
        'Group balances',
        'Shows how much each person owes or is owed.',
        'You can see at a glance who needs to pay whom.',
        'After a holiday, you see that you owe Sam 40 and Priya owes you 15.',
      ],
      [
        'Uneven splits',
        'Split by shares, percentages or exact amounts.',
        'Fair when people did not use things equally.',
        'Split a dinner bill by what each person ordered.',
      ],
    ],
    useCases: [
      ['Split expenses with friends', ['roommates', 'trips', 'group']],
      ['Share rent and bills with flatmates', ['rent', 'utilities']],
    ],
    advantages: [
      'Everyone sees the same numbers',
      'Works for one-off trips and ongoing households',
    ],
    limitations: ['Works best when everyone in the group uses it', 'Does not move money itself'],
    pricing: 'freemium',
    platforms: ['web', 'android', 'ios'],
  },
  {
    name: 'Demo Budget Book',
    category: 'finance',
    hiddenGem: true,
    tagline: 'See where your money goes each month',
    short: 'A simple spending tracker that groups purchases into monthly budgets.',
    what: 'You log purchases (or import them) and the app sorts them into categories like food, transport and bills, then compares them with the limits you set.',
    problem: 'Many people get to the end of the month without knowing where their salary went.',
    helps:
      'A weekly glance shows which category is over budget, so you can adjust before the month ends rather than after.',
    audience: ['Working professionals', 'Students'],
    examples: [
      'A graduate sets a 200 food budget and gets a nudge when takeaway spending reaches 80% of it.',
      'A family reviews last month’s categories on Sunday evening to plan the next month.',
    ],
    features: [
      [
        'Monthly budgets',
        'Set a limit for each spending category.',
        'Stops small purchases quietly adding up.',
        'A transport budget that warns you before you go over.',
      ],
    ],
    useCases: [['Track my monthly expenses', ['budget', 'salary', 'spending']]],
    advantages: ['Quick to set up', 'Clear monthly overview'],
    limitations: ['Manual entry takes a little discipline'],
    pricing: 'free',
    platforms: ['android', 'ios'],
  },
  {
    name: 'Demo Doc Scanner',
    category: 'utilities',
    featured: true,
    tagline: 'Turn paper into clean PDFs with your phone camera',
    short: 'Scans receipts, forms and notes and saves them as searchable PDFs.',
    what: 'Point your phone camera at a page; the app finds the edges, straightens the image and removes shadows, then saves it as a PDF you can share.',
    problem:
      'You often need a digital copy of a paper document (a signed form, a receipt) and there is no scanner nearby.',
    helps:
      'No trip to a print shop: a clean, readable PDF is ready in seconds and can go straight into an email.',
    audience: ['Students', 'Working professionals', 'Business owners'],
    examples: [
      'A freelancer scans receipts at the end of each week for their accountant.',
      'A student scans handwritten notes to share with a study group.',
    ],
    features: [
      [
        'Edge detection',
        'Crops and straightens pages automatically.',
        'Scans look professional without fiddling.',
        'A crumpled receipt comes out flat and legible.',
      ],
      [
        'Text recognition',
        'Makes the text inside scans searchable.',
        'Find a document later by typing a word in it.',
        'Search “warranty” to find an old appliance receipt.',
      ],
    ],
    useCases: [['Scan documents using my phone', ['pdf', 'receipts', 'forms']]],
    advantages: ['Fast', 'Readable results even in poor light'],
    limitations: ['Very long documents are slow to scan page by page'],
    pricing: 'paid',
    platforms: ['ios', 'android'],
  },
  {
    name: 'Demo Fare Finder',
    category: 'travel',
    tagline: 'Compare airfares across airlines in one search',
    short: 'Searches many airlines and booking sites at once and alerts you when prices drop.',
    what: 'Enter where and when you want to fly; the app compares fares across airlines and shows the cheapest dates around your choice.',
    problem:
      'Flight prices change daily and vary between sites, so finding a fair price takes hours.',
    helps: 'One search replaces many tabs, and price alerts tell you when to book.',
    audience: ['Travellers', 'Students'],
    examples: [
      'A student flexible on dates finds a fare 30% cheaper by flying on a Tuesday.',
      'A family sets an alert in spring for a summer route and books when it drops.',
    ],
    features: [
      [
        'Price alerts',
        'Emails you when a tracked fare changes.',
        'You book at a good moment without checking every day.',
        'Get told when Delhi–Goa drops below your target.',
      ],
    ],
    useCases: [['Find cheap flights', ['airfare', 'travel', 'deals']]],
    advantages: ['Saves time comparing sites'],
    limitations: ['Final price is set by the airline or booking site'],
    pricing: 'free',
    platforms: ['web', 'android', 'ios'],
  },
  {
    name: 'Demo Task Planner',
    category: 'productivity',
    featured: true,
    tagline: 'Organise your day with simple to-do lists',
    short: 'Tasks, reminders and projects in one tidy place.',
    what: 'Write tasks in plain language (“pay rent every 1st”), group them into projects and get reminded at the right time.',
    problem: 'When to-dos live in your head, notes and chats, things slip through the cracks.',
    helps:
      'Everything you have to do is in one list, sorted by what is due, so you can stop worrying about forgetting.',
    audience: ['Working professionals', 'Students', 'Everyday users'],
    examples: [
      'A manager keeps weekly team tasks separate from personal errands.',
      'A student lists every assignment with its due date at the start of term.',
    ],
    features: [
      [
        'Natural-language dates',
        'Understands “tomorrow at 5” or “every Monday”.',
        'Adding a task takes seconds.',
        'Type “call mum Sunday 6pm” and it is scheduled.',
      ],
    ],
    useCases: [['Organise my daily tasks', ['todo', 'reminders', 'to-do list']]],
    advantages: ['Quick capture', 'Works across devices'],
    limitations: ['Advanced features need a paid plan'],
    pricing: 'freemium',
    platforms: ['web', 'android', 'ios', 'windows', 'macos'],
  },
  {
    name: 'Demo Word Coach',
    category: 'education',
    hiddenGem: true,
    tagline: 'Practise a new language in five minutes a day',
    short: 'Short daily lessons for vocabulary, listening and speaking.',
    what: 'Gives you bite-sized lessons and reviews words just before you are likely to forget them.',
    problem:
      'Learning a language takes regular practice, and long classes are hard to fit into a busy day.',
    helps: 'A few minutes on the bus each day adds up, and reminders keep the habit going.',
    audience: ['Students', 'Travellers', 'Working professionals'],
    examples: [
      'A nurse moving abroad practises English every lunch break.',
      'A traveller learns basic phrases in the month before a trip.',
    ],
    features: [
      [
        'Spaced review',
        'Brings back words at the right intervals.',
        'You remember more with less time.',
        'Words you got wrong come back the next day.',
      ],
    ],
    useCases: [['Learn English', ['language', 'vocabulary', 'speaking']]],
    advantages: ['Fits in short breaks'],
    limitations: ['Not a substitute for real conversation practice'],
    pricing: 'freemium',
    platforms: ['android', 'ios', 'web'],
  },
  {
    name: 'Demo Vault',
    category: 'security-privacy',
    tagline: 'Keep every password safe behind one',
    short: 'A password manager that creates and remembers strong passwords for you.',
    what: 'Stores your logins in an encrypted vault and fills them in on websites and apps.',
    problem: 'Reusing the same password everywhere means one leak can expose all your accounts.',
    helps: 'You remember one strong password; the app creates unique ones for everything else.',
    audience: ['Everyday users', 'Working professionals', 'Families'],
    examples: [
      'A family shares the Wi-Fi and streaming passwords safely.',
      'A freelancer keeps client logins separate from personal ones.',
    ],
    features: [
      [
        'Password generator',
        'Creates long, random passwords.',
        'Each account gets a password nobody can guess.',
        'Sign up to a new shop with a 20-character password you never type.',
      ],
    ],
    useCases: [['Manage passwords securely', ['passwords', 'login', 'security']]],
    advantages: ['Strong, unique passwords everywhere'],
    limitations: ['If you forget the main password, recovery can be hard'],
    pricing: 'subscription',
    platforms: ['web', 'android', 'ios', 'windows', 'macos', 'linux'],
  },
  {
    name: 'Demo Clip Editor',
    category: 'creativity-design',
    tagline: 'Edit videos on your phone without pro software',
    short: 'Trim clips, add music and captions, and export for social media.',
    what: 'Lets you cut and arrange clips on a timeline, add text and music, and export in the right size for each platform.',
    problem:
      'Professional video software is expensive and hard to learn for a quick family or social video.',
    helps: 'You can make a tidy video in minutes on the device you filmed it with.',
    audience: ['Creators', 'Everyday users', 'Business owners'],
    examples: [
      'A café owner makes a 30-second menu video for social media.',
      'A parent edits holiday clips into a short film for grandparents.',
    ],
    features: [
      [
        'Auto captions',
        'Generates subtitles from speech.',
        'Videos work even with the sound off.',
        'Captions appear automatically on a talking-head clip.',
      ],
    ],
    useCases: [['Edit videos without professional software', ['video', 'editing', 'social media']]],
    advantages: ['Easy to learn'],
    limitations: ['Limited for long or complex projects'],
    pricing: 'freemium',
    platforms: ['android', 'ios'],
  },
];

const sql = postgres(url, { max: 1, onnotice: () => {} });
try {
  await sql.begin(async (tx) => {
    await tx`delete from public.apps where slug like 'demo-%'`;
    await tx`delete from public.collections where slug like 'demo-%'`;
    const ids = {};
    for (const d of DEMO) {
      const slug = d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const website = `https://${slug.replace('demo-', '')}.example.com`;
      const [{ id }] = await tx`
        insert into public.apps (name, slug, tagline, short_description, what_it_does, problem_solved, how_it_helps,
          target_audience, advantages, limitations, real_life_examples, website_url, pricing_model, pricing_details,
          is_featured, is_hidden_gem, status)
        values (${d.name}, ${slug}, ${d.tagline}, ${d.short}, ${d.what}, ${d.problem}, ${d.helps}, ${d.audience},
          ${d.advantages}, ${d.limitations}, ${d.examples}, ${website}, ${d.pricing},
          ${tx.json({ summary: 'Demo data: not real pricing.', hasFreePlan: d.pricing === 'free' || d.pricing === 'freemium' })},
          ${Boolean(d.featured)}, ${Boolean(d.hiddenGem)}, 'in_review')
        returning id`;
      ids[slug] = id;
      await tx`insert into public.app_categories (app_id, category_id, is_primary)
        select ${id}, id, true from public.categories where slug = ${d.category}`;
      for (const p of d.platforms)
        await tx`insert into public.app_platforms (app_id, platform) values (${id}, ${p})`;
      for (const [i, [name, description, benefit, example]] of d.features.entries()) {
        await tx`insert into public.app_features (app_id, name, description, user_benefit, example, position)
          values (${id}, ${name}, ${description}, ${benefit}, ${example}, ${i})`;
      }
      for (const [i, [title, keywords]] of d.useCases.entries()) {
        await tx`insert into public.app_use_cases (app_id, title, keywords, position) values (${id}, ${title}, ${keywords}, ${i})`;
      }
      await tx`insert into public.app_sources (app_id, source_name, source_url, source_type, notes, verified_at)
        values (${id}, 'Demo official website', ${website}, 'official_website', 'Fictional demo source', now())`;
      await tx`update public.apps set status = 'approved', last_verified_at = now() where id = ${id}`;
      await tx`update public.apps set status = 'published' where id = ${id}`;
      const views = Math.floor(Math.random() * 12);
      for (let v = 0; v < views; v++) {
        await tx`insert into public.analytics_events (event_name, app_id, anonymous_id) values ('app_viewed', ${id}, 'demoseed01')`;
      }
    }
    await tx`insert into public.app_relations (app_id, related_app_id, relation_type, note)
      values (${ids['demo-splitter']}, ${ids['demo-budget-book']}, 'complementary', 'Track your own spending alongside shared costs.')`;

    const collections = [
      [
        'Demo: apps that help you save money',
        'demo-save-money',
        'Tools for seeing where money goes and spending less without much effort.',
        'finance',
        [
          ['demo-budget-book', 'The simplest way to see your monthly spending.'],
          ['demo-splitter', 'Stops small shared costs from slipping through.'],
          ['demo-fare-finder', 'Cheaper travel by being flexible with dates.'],
        ],
      ],
      [
        'Demo: apps every student should know',
        'demo-apps-for-students',
        'Scanning notes, planning assignments and learning on the go.',
        null,
        [
          ['demo-task-planner', 'Every deadline in one list.'],
          ['demo-doc-scanner', 'Share handwritten notes as clean PDFs.'],
          ['demo-word-coach', 'Five minutes of language practice a day.'],
        ],
      ],
    ];
    for (const [title, slug, description, cat, entries] of collections) {
      const [{ id }] = await tx`
        insert into public.collections (title, slug, description, category_id, status, published_at, is_featured)
        values (${title}, ${slug}, ${description}, (select id from public.categories where slug = ${cat}), 'published', now(), true)
        returning id`;
      for (const [i, [appSlug, note]] of entries.entries()) {
        await tx`insert into public.collection_apps (collection_id, app_id, position, editorial_note) values (${id}, ${ids[appSlug]}, ${i}, ${note})`;
      }
    }
  });
  console.log(`Seeded ${DEMO.length} demo apps and 2 demo collections (local only).`);
} finally {
  await sql.end();
}
