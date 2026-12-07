-- ============================================================================
-- EVNTRA (ZEAL Zibacar) — Supabase PostgreSQL Schema, Indexes, RBAC RLS & Realtime
-- Follows Supabase & Postgres Security/Performance Best Practices
-- ============================================================================

-- Uses PostgreSQL 13+ built-in gen_random_uuid() (keeps public schema clean)

-- Dedicated non-exposed schema for internal SECURITY DEFINER helpers
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- 1. User Profiles Table (linked to auth.users with strict RBAC role)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  role text not null default 'user' check (role in ('user', 'owner')),
  roll text default '',
  dept text default 'Computer Applications',
  phone text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Events Table
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  category text not null default 'Tech' check (category in ('Tech', 'Workshop', 'Seminar', 'Cultural', 'Sports', 'Art', 'Business', 'General')),
  date text not null,
  time text default '10:00 AM – 05:00 PM IST',
  venue text default 'ZEAL Zibacar — Central Auditorium',
  price numeric(10, 2) not null default 0,
  capacity integer not null default 150,
  image text default 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Bookings Table (one pass per student per event)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  user_name text not null,
  user_email text not null,
  user_roll text not null,
  user_dept text default 'Computer Applications',
  user_phone text default '',
  pass_code text not null unique,
  checked_in boolean not null default false,
  booked_at timestamptz not null default now(),
  constraint unique_user_event_booking unique (event_id, user_id)
);

-- 4. Owner Notifications Table
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'NEW_BOOKING' check (type in ('NEW_BOOKING', 'EVENT_CREATED', 'EVENT_UPDATED', 'CHECKIN')),
  message text not null,
  event_id uuid references public.events(id) on delete cascade,
  event_title text default '',
  booking_id uuid references public.bookings(id) on delete cascade,
  user_name text default '',
  user_email text default '',
  pass_code text default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. Indexes on Foreign Keys & RLS Filter Columns
create index if not exists idx_events_created_by on public.events (created_by);
create index if not exists idx_events_category on public.events (category);
create index if not exists idx_bookings_event_id on public.bookings (event_id);
create index if not exists idx_bookings_user_id on public.bookings (user_id);
create index if not exists idx_bookings_pass_code on public.bookings (pass_code);
create index if not exists idx_notifications_event_id on public.notifications (event_id);
create index if not exists idx_notifications_booking_id on public.notifications (booking_id);
create index if not exists idx_notifications_unread on public.notifications (read) where read = false;

-- 6. Auto-create Profile Row on Supabase Auth Signup (always defaults role to 'user')
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, email, role, roll, dept, phone)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'name',
      new.raw_user_meta_data->>'full_name',
      split_part(new.email, '@', 1)
    ),
    lower(new.email),
    'user',
    coalesce(new.raw_user_meta_data->>'roll', ''),
    coalesce(new.raw_user_meta_data->>'dept', 'Computer Applications'),
    coalesce(new.raw_user_meta_data->>'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'auth' and c.relname = 'users' and t.tgname = 'on_auth_user_created'
  ) then
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute procedure private.handle_new_user();
  end if;
end $$;

-- 7. Helper function in non-exposed private schema checking caller's authoritative role
create or replace function private.get_my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

grant usage on schema private to authenticated;
revoke all on function private.get_my_role() from public, anon;
grant execute on function private.get_my_role() to authenticated;

-- Public-safe aggregate seat count RPC (returns only event_id + count, never student PII)
create or replace function public.get_event_booking_counts()
returns table(event_id uuid, booked_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select event_id, count(*)::bigint as booked_count
  from public.bookings
  group by event_id;
$$;

revoke all on function public.get_event_booking_counts() from public;
grant execute on function public.get_event_booking_counts() to anon, authenticated;

-- 8. Expose Data API Grants Cleanly alongside RLS
grant usage on schema public to anon, authenticated;
grant select on public.events to anon, authenticated;
grant insert, update, delete on public.events to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.bookings to authenticated;
grant select, insert, update on public.notifications to authenticated;

-- 9. Enable Row Level Security (RLS) on every exposed table
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.bookings enable row level security;
alter table public.notifications enable row level security;

-- Profiles RLS Policies
drop policy if exists "Users read own profile or owner reads all" on public.profiles;
create policy "Users read own profile or owner reads all"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or (select private.get_my_role()) = 'owner');

drop policy if exists "Users insert own user profile" on public.profiles;
create policy "Users insert own user profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id and role = 'user');

drop policy if exists "Users update own profile without escalating role" on public.profiles;
create policy "Users update own profile without escalating role"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id and role = (select private.get_my_role()));

-- Events RLS Policies
drop policy if exists "Anyone can view public events" on public.events;
create policy "Anyone can view public events"
  on public.events for select
  to anon, authenticated
  using (true);

drop policy if exists "Only owner can create events" on public.events;
create policy "Only owner can create events"
  on public.events for insert
  to authenticated
  with check ((select private.get_my_role()) = 'owner');

drop policy if exists "Only owner can update events" on public.events;
create policy "Only owner can update events"
  on public.events for update
  to authenticated
  using ((select private.get_my_role()) = 'owner')
  with check ((select private.get_my_role()) = 'owner');

drop policy if exists "Only owner can delete events" on public.events;
create policy "Only owner can delete events"
  on public.events for delete
  to authenticated
  using ((select private.get_my_role()) = 'owner');

-- Bookings RLS Policies
drop policy if exists "Users see own bookings and owner sees all" on public.bookings;
create policy "Users see own bookings and owner sees all"
  on public.bookings for select
  to authenticated
  using ((select auth.uid()) = user_id or (select private.get_my_role()) = 'owner');

drop policy if exists "Students can create own booking" on public.bookings;
create policy "Students can create own booking"
  on public.bookings for insert
  to authenticated
  with check ((select auth.uid()) = user_id and (select private.get_my_role()) = 'user');

drop policy if exists "Users can cancel own booking or owner can delete" on public.bookings;
create policy "Users can cancel own booking or owner can delete"
  on public.bookings for delete
  to authenticated
  using ((select auth.uid()) = user_id or (select private.get_my_role()) = 'owner');

drop policy if exists "Only owner can update check-in status" on public.bookings;
create policy "Only owner can update check-in status"
  on public.bookings for update
  to authenticated
  using ((select private.get_my_role()) = 'owner')
  with check ((select private.get_my_role()) = 'owner');

-- Notifications RLS Policies (Owner Only for reads/updates; authenticated student can insert booking notification)
drop policy if exists "Only owner reads notifications" on public.notifications;
create policy "Only owner reads notifications"
  on public.notifications for select
  to authenticated
  using ((select private.get_my_role()) = 'owner');

drop policy if exists "Authenticated student booking notification insert" on public.notifications;
create policy "Authenticated student booking notification insert"
  on public.notifications for insert
  to authenticated
  with check (
    (select auth.uid()) is not null
    and exists (
      select 1 from public.bookings b
      where b.id = booking_id and b.user_id = (select auth.uid())
    )
  );

drop policy if exists "Only owner updates notifications" on public.notifications;
create policy "Only owner updates notifications"
  on public.notifications for update
  to authenticated
  using ((select private.get_my_role()) = 'owner')
  with check ((select private.get_my_role()) = 'owner');

-- 10. Enable Supabase Realtime Publication
do $$
begin
  alter publication supabase_realtime add table public.events;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.bookings;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end $$;

-- 11. Seed 29 Official ZEAL Zibacar Campus Events (runs once when table is empty)
insert into public.events (title, description, category, date, time, venue, price, capacity, image)
select v.title, v.description, v.category, v.date, v.time, v.venue, v.price, v.capacity, v.image
from (values
  ('TechFest 2026 — ZEAL Zibacar National Tech Summit', 'ZEAL Zibacar''s premier national technology festival featuring breakthrough tech showcases, cloud computing keynotes, AI agent architecture sprints, and collegiate competitions judged by Pune tech leaders.', 'Tech', '2026-12-05', '10:00 AM – 06:00 PM IST', 'ZEAL Zibacar — Chhatrapati Shivaji Maharaj Central Auditorium', 200, 300, 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80'),
  ('Code Clash 2026 — Algorithmic Hack Battle', 'High-stakes speed algorithmic coding arena at ZEAL Zibacar. Solve complex challenges in C++, Python, or Java with real-time leaderboard tracking and tech placement interview rounds.', 'Tech', '2026-12-12', '09:30 AM – 02:30 PM IST', 'ZEAL Zibacar — Advanced MCA & Computer Computing Lab 3', 100, 80, 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80'),
  ('Cyber Security CTF & Red-Team Defense Workshop', 'Hands-on penetration testing, reverse engineering, web vulnerability assessment, and live Capture-The-Flag (CTF) tournament with industry mentors at ZEAL Zibacar.', 'Workshop', '2026-12-18', '02:00 PM – 06:30 PM IST', 'ZEAL Zibacar — MBA Executive Seminar Hall B', 150, 60, 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=800&auto=format&fit=crop&q=80'),
  ('AI Innovation Summit — Frontier Intelligence', 'Distinguished industry experts, MCA/MBA researchers, and tech pioneers explore generative models, physical AI robotics, and the enterprise frontiers of machine intelligence at ZEAL Zibacar.', 'Seminar', '2027-01-09', '11:00 AM – 04:00 PM IST', 'ZEAL Zibacar — Executive Boardroom & Management Conclave Hall', 250, 200, 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=800&auto=format&fit=crop&q=80'),
  ('AURA 2026 — ZEAL Zibacar Cultural Gala & Symphony Night', 'An electric inter-collegiate cultural night at ZEAL Zibacar Amphitheatre: live indie fusion bands, classical symphony, contemporary dance showdowns, and celebrity star night.', 'Cultural', '2026-12-22', '06:00 PM – 10:30 PM IST', 'ZEAL Zibacar — Central Open Air Amphitheatre & South Quad', 50, 500, 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&auto=format&fit=crop&q=80'),
  ('Inter-Collegiate Sports Mania 2027', 'ZEAL Zibacar''s university sports championship covering cricket, football, basketball, badminton, table tennis, and athletics with official college trophies.', 'Sports', '2027-01-16', '08:00 AM – 05:00 PM IST', 'ZEAL Zibacar — University Sports Arena & Main Turf Ground', 80, 400, 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=800&auto=format&fit=crop&q=80'),
  ('Campus Lens Photography & Framing Exhibition', 'Curated photography exhibition and framing contest capturing "Raw Campus Geometry" and "Student Spirit" across ZEAL Zibacar, evaluated by veteran photojournalists.', 'Art', '2026-11-28', '10:00 AM – 04:00 PM IST', 'ZEAL Zibacar — Visual Arts & Photography Gallery', 60, 100, 'https://images.unsplash.com/photo-1452587925148-ce544e77e70d?w=800&auto=format&fit=crop&q=80'),
  ('Founders Pitch & Student Venture Expo', 'Student startup demo day at ZEAL Zibacar. Pitch early-stage tech, SaaS, and management business prototypes to angel investors and venture capitalists for equity-free seed grants.', 'Business', '2027-01-23', '10:00 AM – 03:30 PM IST', 'ZEAL Zibacar — Innovation & Startup Incubation Center (EDC Cell)', 120, 150, 'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=800&auto=format&fit=crop&q=80'),
  ('Autonomous Drone Racing Grand Prix', 'High-speed obstacle navigation and computer-vision autonomous quadcopter racing through illuminated LED hoops at speeds up to 90 km/h at ZEAL Zibacar Complex.', 'Tech', '2027-01-30', '01:00 PM – 06:00 PM IST', 'ZEAL Zibacar — Indoor Sports Complex Arena', 180, 120, 'https://images.unsplash.com/photo-1527977966376-1c8408f9f108?w=800&auto=format&fit=crop&q=80'),
  ('Design Systems & Micro-Interactions Masterclass', 'Interactive front-end workshop at ZEAL Zibacar: construct enterprise Figma token pipelines, animate spring-physics micro-interactions in code, and build responsive UI libraries.', 'Workshop', '2027-02-05', '03:00 PM – 07:00 PM IST', 'ZEAL Zibacar — Digital Design & Media Studio 4', 90, 50, 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?w=800&auto=format&fit=crop&q=80'),
  ('Battle of the Bands — Live Rock Extravaganza', '12 collegiate bands clash live on the ZEAL Zibacar Quad concert stage with arena audio, pyrotechnics, and celebrity musician judges.', 'Cultural', '2027-02-14', '07:00 PM – 11:00 PM IST', 'ZEAL Zibacar — South Quad Concert Stage', 100, 600, 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=800&auto=format&fit=crop&q=80'),
  ('Esports Collegiate LAN Championship', 'Official collegiate esports LAN battle: 5v5 tactical Valorant brackets and 1v1 FC26 tournaments on 240Hz tournament rigs with live shoutcasting at ZEAL Zibacar.', 'Sports', '2027-02-20', '10:00 AM – 08:00 PM IST', 'ZEAL Zibacar — Multi-Purpose Hall & Gaming LAN Arena', 150, 250, 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'),
  ('Annual Gathering IV: Grand University Gala & Alumni Conclave', 'ZEAL Zibacar''s flagship 4-day annual tradition: Night 1 Alumni Conclave, Night 2 Academic Honors & Faculty Awards, Night 3 Theatrical Drama, Night 4 Grand Star Gala.', 'Cultural', '2027-01-14', '05:30 PM – 10:30 PM IST', 'ZEAL Zibacar — Grand Central Quadrangle & Lawns', 150, 800, 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&auto=format&fit=crop&q=80'),
  ('Nexus 24/7 Workspace & Innovation Lab Pass', 'Round-the-clock student innovation access at ZEAL Zibacar: 120 workstations, 3D printing suites, IoT testing benches, gigabit WiFi, and team collaboration pods.', 'Workshop', '2027-01-10', '24/7 Round-The-Clock Access', 'ZEAL Zibacar — Nexus 24/7 Workspace & Innovation Lab', 0, 120, 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&auto=format&fit=crop&q=80'),
  ('MindSpark 2027 — National Robotics & AI Grand Prix', 'The iconic national robotics championship at ZEAL Zibacar: Robowars (heavyweight/featherweight), autonomous line-followers, obstacle bot navigation, and robo-soccer tournament with collegiate teams.', 'Tech', '2027-02-26', '09:00 AM – 06:00 PM IST', 'ZEAL Zibacar — Robotics & AI Systems Arena', 250, 350, 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=800&auto=format&fit=crop&q=80'),
  ('Tarang 2027 — Classical Fusion & Sufi Symphony Night', 'An evocative evening of classical Indian ragas, contemporary Sufi fusion, sitar-guitar duets, and meditative vocal performances under the stars at ZEAL Zibacar.', 'Cultural', '2027-03-05', '06:30 PM – 10:30 PM IST', 'ZEAL Zibacar — Central Open Air Amphitheatre & South Quad', 100, 600, 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80'),
  ('CyberShield — Collegiate Ethical Hacking & Red-Team CTF', 'Non-stop 24-hour jeopardy-style and attack-defense cyber tournament. Reverse-engineer binaries, break web protocols, exploit zero-days, and conquer root flags.', 'Tech', '2027-03-12', '10:00 AM – 10:00 AM (24H IST)', 'ZEAL Zibacar — Advanced MCA & Computer Computing Lab 3', 180, 100, 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800&auto=format&fit=crop&q=80'),
  ('Zibacar Premier League (ZPL) — Football & Futsal Derby', 'ZEAL Zibacar''s inter-collegiate sports championship: premier 11v11 university soccer cup and high-octane 5v5 floodlit night futsal tournament with teams from 30+ colleges.', 'Sports', '2027-03-18', '08:00 AM – 06:00 PM IST', 'ZEAL Zibacar — University Sports Arena & Main Turf Ground', 120, 450, 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=800&auto=format&fit=crop&q=80'),
  ('Generative AI & Autonomous Agent Architecture Bootcamp', 'Build production-grade multimodal agent workflows, vector search pipelines, local model quantization, and agentic tool-use loops guided by top AI research mentors.', 'Workshop', '2027-03-24', '11:00 AM – 05:00 PM IST', 'ZEAL Zibacar — MBA Executive Seminar Hall B', 200, 75, 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80'),
  ('Rhythm Pulse — National Collegiate Western Dance Battle', 'Explosive choreography, locking, popping, breaking, and collegiate crew showdowns judged by renowned celebrity choreographers on ZEAL Zibacar''s grand stage.', 'Cultural', '2027-03-29', '05:00 PM – 10:00 PM IST', 'ZEAL Zibacar — Chhatrapati Shivaji Maharaj Central Auditorium', 80, 700, 'https://images.unsplash.com/photo-1547153760-18fc86324498?w=800&auto=format&fit=crop&q=80'),
  ('Quantum Computing & Photonic Qubits Conclave', 'Exploring superconducting qubits, photonic quantum interconnects, quantum key distribution (QKD), and variational quantum algorithms with academic and industry pioneers.', 'Seminar', '2027-04-03', '10:30 AM – 03:30 PM IST', 'ZEAL Zibacar — Executive Boardroom & Management Conclave Hall', 150, 120, 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=800&auto=format&fit=crop&q=80'),
  ('Formula Student & Electric Vehicle (EV) Racing Expo', 'Live rollout, dyno testing, and aerodynamic demonstration of custom-engineered collegiate electric Formula race cars, telemetry dashboards, and battery management tech.', 'Tech', '2027-04-08', '09:30 AM – 05:30 PM IST', 'ZEAL Zibacar — Innovation & Startup Incubation Center (EDC Cell)', 100, 250, 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=800&auto=format&fit=crop&q=80'),
  ('Venture Catalyst: Shark Tank Campus Edition', 'Top 15 collegiate founder teams pitch live before marquee venture capital partners and angel investors for immediate term-sheet commitments, incubations, and cash grants.', 'Business', '2027-04-14', '11:00 AM – 04:30 PM IST', 'ZEAL Zibacar — Innovation & Startup Incubation Center (EDC Cell)', 150, 180, 'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=800&auto=format&fit=crop&q=80'),
  ('National Collegiate Basketball & Volleyball Slam', 'High-intensity collegiate hoop and spike tournament: 24 university teams battling through knockout brackets with digital scoreboards and varsity scouts.', 'Sports', '2027-04-19', '08:30 AM – 06:30 PM IST', 'ZEAL Zibacar — Indoor Sports Complex Arena', 60, 350, 'https://images.unsplash.com/photo-1546519638-68e109498ffc?w=800&auto=format&fit=crop&q=80'),
  ('Full-Stack Rust & WebAssembly Systems Sprint', 'Zero-cost abstractions, memory safety without garbage collection, building blazing-fast microservices in Axum, and deploying WebAssembly modules directly into browser threads.', 'Workshop', '2027-04-24', '01:00 PM – 06:00 PM IST', 'ZEAL Zibacar — Advanced MCA & Computer Computing Lab 3', 120, 60, 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&auto=format&fit=crop&q=80'),
  ('Kala-Kriti: Inter-University Photography & Short Film Fest', 'Grand showcase of student documentary shorts, street photography galleries, drone cinematography reels, and portrait art exhibitions evaluated by national film critics.', 'Art', '2027-04-28', '10:00 AM – 04:30 PM IST', 'ZEAL Zibacar — Visual Arts & Photography Gallery', 50, 120, 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=800&auto=format&fit=crop&q=80'),
  ('AeroFest: Drone Flight Obstacle & Airshow Derby', 'High-altitude payload dropping, precision GPS waypoint navigation, collision-avoidance aerial hurdles, and fixed-wing RC aircraft stunt showcases.', 'Tech', '2027-05-03', '10:00 AM – 05:00 PM IST', 'ZEAL Zibacar — University Sports Arena & Main Turf Ground', 160, 200, 'https://images.unsplash.com/photo-1508614589041-895b88991e3e?w=800&auto=format&fit=crop&q=80'),
  ('Kavya & Dastaan: National Spoken Word & Poetry Slam', 'Heartfelt verses, fiery slam poetry in Hindi, English, and Marathi, acoustic background scoring, and open-mic recitations by acclaimed collegiate poets and lyricists.', 'Cultural', '2027-05-08', '06:00 PM – 09:30 PM IST', 'ZEAL Zibacar — Central Open Air Amphitheatre & South Quad', 50, 400, 'https://images.unsplash.com/photo-1455390582262-044cdead277a?w=800&auto=format&fit=crop&q=80'),
  ('Regatta 2027: Annual Water Sports & Boat Festival', 'ZEAL Zibacar''s signature water sports tradition: eight-man shell racing, kayaking sprints, and the spellbinding illuminated boat procession on the waterfront.', 'Sports', '2027-05-15', '04:00 PM – 09:30 PM IST', 'ZEAL Zibacar — Historic Water Sports Club & Regatta Arena', 100, 1000, 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800&auto=format&fit=crop&q=80')
) as v(title, description, category, date, time, venue, price, capacity, image)
where not exists (select 1 from public.events);
