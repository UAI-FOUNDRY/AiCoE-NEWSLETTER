// MOCK DATA ONLY. Replace store.tsx actions with Axios calls to the real backend later.
export type Status = 'draft' | 'pending' | 'changes_requested' | 'rejected' | 'published'
export type Role = 'primary_admin' | 'secondary_admin' | 'club_admin'
export interface Club { slug: string; name: string; blurb: string; president: string; phone: string; socials: { discord: string; instagram: string; linkedin: string } }
export interface User { email: string; name: string; role: Role; club?: string }
export interface Ev { id: string; club: string; title: string; short: string; category: string; date: string; venue: string; regUrl: string; status: Status; feedback?: string; img?: string; video?: string; history: { by: string; action: string; note?: string }[] }
// PLACEHOLDERS: replace each club's president, phone and social links with the real ones before going live.
// The social links currently point to each site's home page so every icon works; use e.g. https://discord.gg/<invite>, https://www.instagram.com/<handle>, https://www.linkedin.com/company/<page>.
const soc = { discord: 'https://discord.com', instagram: 'https://www.instagram.com', linkedin: 'https://www.linkedin.com' }
export const CLUBS: Club[] = [
  { slug: 'ai-connectx', name: 'AI ConnectX', blurb: 'Connecting students with industry, alumni and each other.', president: 'To be added', phone: '+91 90000 00001', socials: { ...soc } },
  { slug: 'ai-foundry', name: 'AI Foundry', blurb: 'Learn AI fundamentals by building along.', president: 'To be added', phone: '+91 90000 00002', socials: { ...soc } },
  { slug: 'ai-builders', name: 'AI Builders', blurb: 'Project teams, hackathons and shipped demos.', president: 'To be added', phone: '+91 90000 00003', socials: { ...soc } },
  { slug: 'ai-pulse', name: 'AI Pulse', blurb: 'AI news, research reading groups and ethics debates.', president: 'To be added', phone: '+91 90000 00004', socials: { ...soc } }]
export const CATEGORIES = ['Workshop', 'Hackathon', 'Talk', 'Meetup', 'Announcement', 'Achievement']
export const USERS: User[] = [
  { email: 'primary@aicoe.edu', name: 'Primary Admin', role: 'primary_admin' },
  { email: 'secondary@aicoe.edu', name: 'Secondary Admin', role: 'secondary_admin' },
  ...CLUBS.map(c => ({ email: c.slug + '@aicoe.edu', name: c.name + ' Admin', role: 'club_admin' as Role, club: c.slug }))]
const e = (id: string, club: string, title: string, category: string, date: string, venue: string, status: Status, short: string, feedback?: string, img?: string, video?: string): Ev =>
  ({ id, club, title, short, category, date, venue, regUrl: 'https://example.com/register', status, feedback, img, video, history: [] })
export const SEED: Ev[] = [
  // Recent (past) events. Photos live in /public/events. Swap the files, or point img at any image URL, to use real photos.
  e('8', 'ai-foundry', 'Python for AI Bootcamp', 'Workshop', '2026-09-20', 'Lab 3', 'published', 'A full-day bootcamp covering Python, NumPy and a first model trained from scratch.', undefined, '/events/python-bootcamp.svg'),
  e('9', 'ai-builders', 'Autumn Hackathon', 'Hackathon', '2026-09-14', 'Innovation Lab, Block C', 'published', '36 hours, 18 teams and a lot of shipped prototypes.', undefined, '/events/autumn-hackathon.svg'),
  e('10', 'ai-connectx', 'Industry Meet: Careers in AI', 'Talk', '2026-09-06', 'Auditorium', 'published', 'Engineers and hiring managers on what they look for in AI graduates.', undefined, '/events/industry-meet.svg'),
  e('11', 'ai-pulse', 'AI Ethics Debate Night', 'Meetup', '2026-08-28', 'Library Room 4', 'published', 'Two teams, one motion: should AI write graded work?', undefined, '/events/ethics-debate.svg'),
  e('12', 'ai-connectx', 'Club Fair 2026', 'Announcement', '2026-08-12', 'Main Quad', 'published', 'All four clubs opened their doors to new members.', undefined, '/events/club-fair.svg'),
  e('13', 'ai-builders', 'Project Showcase Week', 'Achievement', '2026-08-05', 'Innovation Lab, Block C', 'published', 'Teams demoed their summer projects to faculty and peers.', undefined, '/events/project-showcase.svg'),
  e('1', 'ai-builders', '24-hour Build Sprint', 'Hackathon', '2026-10-17', 'Innovation Lab, Block C', 'published', 'Teams of four ship a working AI prototype overnight.'),
  e('2', 'ai-foundry', 'Intro to Neural Networks', 'Workshop', '2026-10-09', 'Seminar Hall 2', 'published', 'A hands-on first session. Bring a laptop, no prior experience needed.'),
  e('3', 'ai-connectx', 'Alumni Talk: AI in Product Teams', 'Talk', '2026-10-22', 'Auditorium', 'published', 'Three alumni share how they work with ML teams day to day.'),
  e('4', 'ai-pulse', 'Reading Group: Alignment Basics', 'Meetup', '2026-10-12', 'Library Room 4', 'published', 'We read and discuss one short paper each week.'),
  e('5', 'ai-pulse', 'Responsible AI Panel', 'Talk', '2026-11-05', 'Auditorium', 'pending', 'Faculty and students debate where AI should and should not be used.'),
  e('6', 'ai-builders', 'Demo Day', 'Achievement', '2026-11-14', 'Innovation Lab, Block C', 'pending', 'Showcase of projects built this semester.'),
  e('7', 'ai-foundry', 'Prompting Clinic', 'Workshop', '2026-10-30', 'Lab 3', 'changes_requested', 'Practical prompt design.', 'Please add the full venue and a registration deadline.')]
