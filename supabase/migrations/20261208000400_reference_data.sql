-- Reference data that the product needs in every environment:
-- the 12 launch categories from the PRD (§5.3) and search synonym groups.
-- No application profiles are seeded here: every app must go through editorial review.

insert into public.categories (name, slug, description, icon, position) values
  ('Productivity', 'productivity',
   'Apps that help you plan your day, manage tasks, take notes and get more done with less effort.',
   'list-checks', 1),
  ('Finance', 'finance',
   'Apps for tracking spending, budgeting, splitting bills and staying on top of your money.',
   'wallet', 2),
  ('Education', 'education',
   'Apps for learning new skills, languages and subjects, at your own pace.',
   'graduation-cap', 3),
  ('Health & Fitness', 'health-fitness',
   'Apps for exercise, sleep, mindfulness and building healthier everyday habits.',
   'heart-pulse', 4),
  ('Travel', 'travel',
   'Apps for finding flights and places to stay, planning trips and getting around.',
   'plane', 5),
  ('Lifestyle', 'lifestyle',
   'Apps for cooking, shopping, home life and the small routines that fill a day.',
   'coffee', 6),
  ('Communication', 'communication',
   'Apps for messaging, calls, email and staying in touch with the people who matter.',
   'message-circle', 7),
  ('Creativity & Design', 'creativity-design',
   'Apps for editing photos and videos, designing graphics and making things.',
   'palette', 8),
  ('Entertainment', 'entertainment',
   'Apps for music, podcasts, reading, watching and having fun.',
   'clapperboard', 9),
  ('Utilities', 'utilities',
   'Everyday helpers: scanning, file management, translation, backups and more.',
   'wrench', 10),
  ('Business', 'business',
   'Apps for running a small business or team: invoicing, meetings, collaboration and sales.',
   'briefcase', 11),
  ('Security & Privacy', 'security-privacy',
   'Apps that protect your accounts, passwords, devices and personal data.',
   'shield-check', 12)
on conflict (slug) do nothing;

insert into public.search_synonym_groups (terms) values
  (array['split', 'divide', 'share', 'splitting']),
  (array['expense', 'expenses', 'bill', 'bills', 'cost', 'costs', 'spending', 'spend']),
  (array['budget', 'budgeting', 'money', 'finances', 'personal finance']),
  (array['save', 'saving', 'savings']),
  (array['track', 'tracker', 'tracking', 'monitor', 'log']),
  (array['learn', 'learning', 'study', 'studying', 'practice', 'course', 'lesson']),
  (array['language', 'languages', 'vocabulary', 'grammar']),
  (array['scan', 'scanner', 'scanning', 'digitise', 'digitize']),
  (array['document', 'documents', 'paper', 'paperwork', 'receipt', 'receipts', 'pdf']),
  (array['organise', 'organize', 'organiser', 'organizer', 'organisation', 'organization']),
  (array['task', 'tasks', 'todo', 'to-do', 'checklist', 'reminder', 'reminders']),
  (array['note', 'notes', 'notebook', 'notetaking', 'journal']),
  (array['video', 'videos', 'film', 'clip', 'clips', 'footage']),
  (array['edit', 'editing', 'editor', 'trim']),
  (array['photo', 'photos', 'picture', 'pictures', 'image', 'images']),
  (array['flight', 'flights', 'airfare', 'airline', 'airlines', 'plane']),
  (array['cheap', 'affordable', 'inexpensive', 'discount', 'deal', 'deals']),
  (array['trip', 'travel', 'vacation', 'holiday', 'journey', 'itinerary']),
  (array['hotel', 'hotels', 'accommodation', 'stay', 'hostel']),
  (array['password', 'passwords', 'credential', 'credentials', 'login', 'passkey', 'passkeys']),
  (array['secure', 'security', 'safe', 'protect', 'protection', 'privacy', 'private']),
  (array['distraction', 'distracted', 'focus', 'concentrate', 'concentration']),
  (array['screen', 'screentime', 'usage', 'wellbeing']),
  (array['workout', 'workouts', 'exercise', 'fitness', 'gym', 'training']),
  (array['sleep', 'sleeping', 'insomnia', 'bedtime']),
  (array['meditate', 'meditation', 'mindfulness', 'calm', 'relax', 'stress']),
  (array['chat', 'message', 'messages', 'messaging', 'messenger']),
  (array['meeting', 'meetings', 'conference', 'webinar']),
  (array['calendar', 'schedule', 'scheduling', 'planner', 'agenda', 'appointment']),
  (array['invoice', 'invoices', 'invoicing', 'billing']),
  (array['design', 'graphic', 'graphics', 'poster', 'logo']),
  (array['music', 'song', 'songs', 'playlist']),
  (array['file', 'files', 'storage', 'backup', 'cloud']),
  (array['translate', 'translation', 'translator']),
  (array['recipe', 'recipes', 'cooking', 'meal', 'meals']),
  (array['habit', 'habits', 'routine', 'routines', 'streak']),
  (array['friend', 'friends', 'group', 'roommate', 'roommates', 'flatmate', 'flatmates']),
  (array['automate', 'automation', 'workflow', 'workflows', 'shortcut']),
  (array['collaborate', 'collaboration', 'team', 'teams', 'teamwork']),
  (array['read', 'reading', 'book', 'books', 'ebook', 'ebooks']),
  (array['map', 'maps', 'navigation', 'directions', 'route']);

-- Public bucket for logos, category icons and collection covers.
-- Only the server (service role) uploads; reads are public. Skipped outside Supabase.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('public-assets', 'public-assets', true, 2097152,
            array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
    on conflict (id) do nothing;
  end if;
end
$$;
