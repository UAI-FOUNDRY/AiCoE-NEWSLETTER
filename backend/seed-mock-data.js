const path = require("node:path");
const { Pool } = require("pg");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const API_BASE_URL = (process.env.SEED_API_URL || "http://localhost:5000").replace(/\/+$/, "");
const LOCK_ID = 724610021;

const eventSeeds = [
  {
    title: "AI and Machine Learning Workshop",
    category: "Workshop",
    days: 14,
    time: "10:00 AM–1:00 PM",
    venue: "Innovation Hall, Lab 2",
    description: "Build a practical image-classification workflow, learn how to evaluate a model responsibly, and leave with a small project you can continue after the session. Suitable for students who know basic Python; laptops and starter materials will be provided.",
    image: "https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=80",
  },
  {
    title: "Hackathon 2026",
    category: "Hackathon",
    days: 28,
    time: "9:00 AM Saturday–4:00 PM Sunday",
    venue: "Engineering Block, Collaboration Labs",
    description: "Form a team of up to four and prototype a useful solution to a challenge from campus life. Mentors, beginner-friendly tracks, scheduled check-ins, and a final project showcase make this a welcoming first hackathon as well as a great team-building weekend.",
    image: "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1200&q=80",
  },
  {
    title: "Blockchain Innovation Summit",
    category: "Technology",
    days: 42,
    time: "11:00 AM–3:30 PM",
    venue: "Seminar Hall, Block B",
    description: "Explore real-world blockchain use cases, digital identity, and the trade-offs behind distributed systems through short talks and a student-led panel. The afternoon closes with an interactive design exercise focused on responsible, practical applications.",
    image: "https://images.unsplash.com/photo-1639762681485-074b7f938ba0?auto=format&fit=crop&w=1200&q=80",
  },
  {
    title: "Web Development Bootcamp",
    category: "Workshop",
    days: 56,
    time: "9:30 AM–2:30 PM",
    venue: "Coding Lab, Tech Wing",
    description: "Turn a simple product idea into a responsive web experience in one guided day. Work through semantic HTML, modern CSS, and React fundamentals, then share a working prototype with peers. Bring a laptop; setup help and starter code will be available.",
    image: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80",
  },
  {
    title: "Entrepreneurship and Startup Meetup",
    category: "Entrepreneurship",
    days: 70,
    time: "5:00 PM–7:00 PM",
    venue: "Founders Lounge, Student Center",
    description: "Meet student founders and alumni, hear concise stories about testing early ideas, and join a small-group conversation about customer discovery and first prototypes. Students at every stage—from curious to already building—are welcome.",
    image: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80",
  },
  {
    title: "IoT and Robotics Exhibition",
    category: "Exhibition",
    days: 84,
    time: "10:30 AM–2:30 PM",
    venue: "AICOE Innovation Centre, Main Atrium",
    description: "See student-built sensor projects, small autonomous robots, and connected-device prototypes in action. Project teams will explain their design choices and invite visitors to try live demonstrations throughout the exhibition.",
    image: "https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=1200&q=80",
  },
  {
    title: "Technical Quiz Competition",
    category: "Competition",
    days: 98,
    time: "2:00 PM–4:30 PM",
    venue: "Lecture Theatre 1, Academic Block",
    description: "Take part in a friendly team competition spanning computing, AI, engineering, and digital culture. Teams can register on arrival, and questions are designed to reward curiosity and collaboration—not just memorized facts.",
    image: "https://images.unsplash.com/photo-1529070538774-1843cb3265df?auto=format&fit=crop&w=1200&q=80",
  },
  {
    title: "Cultural Fest",
    category: "Campus Life",
    days: 112,
    time: "4:00 PM–8:00 PM",
    venue: "Central Quad and Student Commons",
    description: "Celebrate the many communities that make up campus with student performances, creative showcases, food stalls, and collaborative activities. All students are invited to attend, volunteer, or register a performance through their club.",
    image: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80",
  },
];

const articleSeeds = [
  {
    title: "Campus technology teams earn recognition for practical AI",
    category: "Achievements",
    featured: true,
    summary: "Student teams presented responsible AI prototypes for accessibility, campus navigation, and learning support at this semester’s innovation showcase.",
    content: "The AICOE innovation showcase brought student researchers, mentors, and campus partners together to demonstrate projects shaped by real needs. Teams shared early results in accessible learning tools, resource discovery, and assistive interfaces.\n\nJudges highlighted the teams’ careful evaluation plans and their willingness to learn from users before scaling a prototype. The recognition is a milestone for the students and a reminder that strong technology starts with a clear problem and a thoughtful process.\n\nStudents interested in contributing can meet project leads through the clubs directory or attend an upcoming open build session.",
  },
  {
    title: "Student project showcase: small prototypes, meaningful campus impact",
    category: "Student Projects",
    summary: "From study-planning tools to smarter energy dashboards, interdisciplinary teams are testing ideas with the people who may use them.",
    content: "This month’s project showcase features student teams working across software, design, and engineering. Their prototypes include a study-planning assistant, a campus energy dashboard, and a low-cost sensor kit for shared spaces.\n\nEach team has paired a technical goal with a feedback plan. Visitors can try the prototypes, speak with the students, and suggest what the next iteration should address.\n\nThe showcase is open to the campus community, and students looking for a team are encouraged to join a club session or contact a project lead after the demos.",
  },
  {
    title: "Hackathon highlights: collaboration turns campus challenges into prototypes",
    category: "Events",
    summary: "Teams spent a weekend framing useful problems, learning new tools, and building demos with support from campus mentors.",
    content: "The latest campus hackathon brought together first-time participants and experienced builders for a weekend of rapid experimentation. Teams chose challenges around student services, accessible information, and everyday campus sustainability.\n\nMentors helped participants scope achievable projects and test assumptions early. The final demos reflected a wide range of approaches—from lightweight web tools to sensor-driven concepts—and every team shared what they learned along the way.\n\nPlanning is already underway for the next edition. Watch the events page for registration details and beginner-friendly preparation sessions.",
  },
  {
    title: "AI research at AICOE: learning to evaluate before scaling",
    category: "Research",
    summary: "Student reading groups are connecting new research with careful evaluation, transparent limitations, and practical campus use cases.",
    content: "AI.Pulse and student researchers have been hosting discussions on how to evaluate emerging AI systems beyond a single headline metric. Recent sessions explored data quality, robustness, privacy, and how to communicate a model’s limitations.\n\nThe group’s format is deliberately accessible: a short research summary, a guided discussion, and time to connect the ideas to ongoing student projects. New participants do not need a research background to join.\n\nThe next sessions will focus on trustworthy evaluation and human-centered deployment. Meeting details are shared through the club and campus calendar pages.",
  },
  {
    title: "Inside the clubs: a semester of builds, reading circles, and new connections",
    category: "Student Life",
    summary: "A look at how AICOE clubs help students find collaborators, explore emerging ideas, and make steady progress on projects.",
    content: "AICOE’s four student clubs create different ways to get involved. AI Foundry supports early-stage ideas, AI Builders runs hands-on project sessions, AI.Pulse hosts research and trend discussions, and AI ConnectX helps students meet collaborators across campus.\n\nThis semester’s activities include open build nights, short research roundups, peer feedback sessions, and informal networking meetups. Students can attend an introductory session before deciding whether to join.\n\nBrowse the clubs page for current descriptions and use the membership action to connect your campus account with a group.",
  },
  {
    title: "Opportunities ahead: workshops, internships, and student project calls",
    category: "Opportunities",
    summary: "Find practical next steps for developing skills, meeting mentors, and sharing a project with the campus community.",
    content: "The coming weeks bring several ways to take the next step: technical workshops for new skills, mentor conversations through the career network, and open calls for student project submissions.\n\nStudents are encouraged to check eligibility and deadlines on each opportunity before applying. Club leads can help participants find collaborators or prepare a short project summary for a showcase.\n\nNew opportunities are posted in campus announcements and the newsletter as details are confirmed.",
  },
];

const announcementSeeds = [
  {
    category: "Hackathon registration",
    title: "Build a team for Hackathon 2026",
    days: 24,
    description: "Registration is open for the campus weekend build challenge. Bring an idea or meet teammates at kickoff; beginner-friendly tracks and mentor support are included.",
    targetUrl: "/events",
  },
  {
    category: "Club recruitment",
    title: "Meet the AICOE clubs and find your project team",
    days: 35,
    description: "AI Foundry, AI Builders, AI.Pulse, and AI ConnectX welcome students interested in prototyping, coding, research conversations, and campus collaboration.",
    targetUrl: "/clubs",
  },
  {
    category: "Technical workshop",
    title: "Save your place at the practical AI workshop",
    days: 12,
    description: "Join a guided session on building and evaluating a small machine-learning project. The workshop is designed for students with basic Python experience.",
    targetUrl: "/events",
  },
  {
    category: "Career opportunity",
    title: "Apply for the student internship and mentor network",
    days: 45,
    description: "Share your interests and availability to be considered for mentor conversations and internship opportunities across technology, research, and product teams.",
    targetUrl: "/newsletter",
  },
  {
    category: "Project submissions",
    title: "Submit a student project for the campus showcase",
    days: 50,
    description: "Student teams can submit a short project summary, the campus need they are addressing, and what feedback would help their next iteration.",
    targetUrl: "/newsletter",
  },
  {
    category: "Campus event update",
    title: "Plan ahead for the AICOE campus calendar",
    days: 60,
    description: "The calendar now brings approved workshops, meetups, and campus events together. Check event details and registration information before you attend.",
    targetUrl: "/calendar",
  },
];

const clubCategories = new Map([
  ["AI Foundry", "AI & Innovation"],
  ["AI Builders", "AI Development"],
  ["AI.Pulse", "AI Research & Trends"],
  ["AI ConnectX", "Community & Networking"],
]);

function dateAfter(days) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function deadlineAfter(days) {
  return `Apply by ${new Date(`${dateAfter(days)}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  })}`;
}

function normalizeRole(role) {
  return String(role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

async function api(pathname, { token, method = "GET", body } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api${pathname}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error(`Cannot reach the backend at ${API_BASE_URL}. Start it and retry.`);
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(`The backend returned an invalid response for ${method} ${pathname}.`);
  }
  if (!response.ok || result.success !== true) {
    throw new Error(`${method} ${pathname} failed (${response.status}): ${result.message || "request rejected"}`);
  }
  return result;
}

async function login(email, password, label) {
  if (!email || !password) {
    throw new Error(`Set the local ${label} email and password environment variables before seeding.`);
  }
  const result = await api("/login", {
    method: "POST",
    body: { email, password },
  });
  return result;
}

async function main() {
  const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });
  const lock = await pool.connect();
  try {
    await lock.query("SELECT pg_advisory_lock($1)", [LOCK_ID]);

    const [primaryLogin, clubLogin] = await Promise.all([
      login(process.env.SEED_PRIMARY_ADMIN_EMAIL, process.env.SEED_PRIMARY_ADMIN_PASSWORD, "SEED_PRIMARY_ADMIN"),
      login(process.env.SEED_CLUB_ADMIN_EMAIL, process.env.SEED_CLUB_ADMIN_PASSWORD, "SEED_CLUB_ADMIN"),
    ]);
    if (normalizeRole(primaryLogin.user?.role) !== "primary_admin") {
      throw new Error("SEED_PRIMARY_ADMIN credentials must belong to an existing primary_admin account.");
    }
    if (normalizeRole(clubLogin.user?.role) !== "club_admin" || !Number.isSafeInteger(clubLogin.user.clubId)) {
      throw new Error("SEED_CLUB_ADMIN credentials must belong to a club_admin assigned to exactly one existing club.");
    }

    const [clubsResponse, eventsResponse, articlesResponse, announcementsResponse] = await Promise.all([
      api("/clubs", { token: primaryLogin.token }),
      api("/events", { token: primaryLogin.token }),
      api("/newsletters"),
      api("/announcements"),
    ]);
    const assignedClub = clubsResponse.clubs.find((club) => club.id === clubLogin.user.clubId);
    if (!assignedClub) {
      throw new Error("The assigned club administrator's club is not available from the clubs API.");
    }

    for (const [clubName, category] of clubCategories) {
      await lock.query(
        `UPDATE clubs
         SET category = $1
         WHERE club_name = $2
           AND NULLIF(BTRIM(category), '') IS NULL`,
        [category, clubName],
      );
    }

    const existingEvents = eventsResponse.events;
    let eventsAdded = 0;
    let eventsApproved = 0;
    for (const seed of eventSeeds) {
      let existing = existingEvents.find((event) => event.title === seed.title && event.club === assignedClub.slug);
      if (!existing) {
        const result = await api("/events", {
          token: clubLogin.token,
          method: "POST",
          body: {
            title: seed.title,
            short: seed.description,
            category: seed.category,
            date: dateAfter(seed.days),
            venue: `${seed.venue} · ${seed.time}`,
            img: seed.image,
            status: "pending",
          },
        });
        existing = result.event;
        existingEvents.push(existing);
        eventsAdded += 1;
      }
      if (existing.status === "pending") {
        const reviewed = await api(`/events/${encodeURIComponent(existing.id)}/review`, {
          token: primaryLogin.token,
          method: "POST",
          body: { action: "approve" },
        });
        Object.assign(existing, reviewed.event);
        eventsApproved += 1;
      } else if (existing.status !== "published") {
        throw new Error(`Seed event "${seed.title}" already exists with status "${existing.status}". Resolve it through the normal club/admin workflow before retrying.`);
      }
    }

    let articlesAdded = 0;
    const existingArticleTitles = new Set(articlesResponse.articles.map((article) => article.title));
    for (const article of articleSeeds) {
      if (existingArticleTitles.has(article.title)) continue;
      await api("/newsletters", {
        token: primaryLogin.token,
        method: "POST",
        body: article,
      });
      existingArticleTitles.add(article.title);
      articlesAdded += 1;
    }

    let announcementsAdded = 0;
    const existingAnnouncementTitles = new Set(announcementsResponse.announcements.map((item) => item.title));
    for (const announcement of announcementSeeds) {
      if (existingAnnouncementTitles.has(announcement.title)) continue;
      await api("/announcements", {
        token: primaryLogin.token,
        method: "POST",
        body: {
          category: announcement.category,
          title: announcement.title,
          description: announcement.description,
          deadline: deadlineAfter(announcement.days),
          targetUrl: announcement.targetUrl,
        },
      });
      existingAnnouncementTitles.add(announcement.title);
      announcementsAdded += 1;
    }

    const [verifiedEvents, verifiedArticles, verifiedAnnouncements, verifiedClubs] = await Promise.all([
      api("/events", { token: primaryLogin.token }),
      api("/newsletters"),
      api("/announcements"),
      api("/clubs"),
    ]);
    const clubSlug = verifiedClubs.clubs.find((club) => club.id === clubLogin.user.clubId)?.slug;
    const publishedSeedEvents = verifiedEvents.events.filter((event) =>
      event.club === clubSlug && eventSeeds.some((seed) => seed.title === event.title && event.status === "published"),
    );
    const articleTitles = new Set(verifiedArticles.articles.map((article) => article.title));
    const announcementTitles = new Set(verifiedAnnouncements.announcements.map((item) => item.title));
    const categoryClubs = verifiedClubs.clubs.filter((club) => clubCategories.has(club.name) && club.category);
    if (
      publishedSeedEvents.length !== eventSeeds.length ||
      !articleSeeds.every((article) => articleTitles.has(article.title)) ||
      !announcementSeeds.every((item) => announcementTitles.has(item.title)) ||
      categoryClubs.length !== clubCategories.size
    ) {
      throw new Error("Seed verification failed: one or more expected published records are missing.");
    }

    console.log(`Seed complete. Added: ${eventsAdded} events, ${articlesAdded} articles, ${announcementsAdded} announcements.`);
    console.log(`Approved during this run: ${eventsApproved} events. Existing clubs enriched: ${categoryClubs.length}; existing records and users preserved.`);
    console.log(`Verified published totals: ${publishedSeedEvents.length} seed events, ${articleSeeds.length} articles, ${announcementSeeds.length} announcements.`);
  } finally {
    try {
      await lock.query("SELECT pg_advisory_unlock($1)", [LOCK_ID]);
    } finally {
      lock.release();
      await pool.end();
    }
  }
}

main().catch((error) => {
  console.error(`Mock data seeding stopped: ${error.message}`);
  process.exitCode = 1;
});
