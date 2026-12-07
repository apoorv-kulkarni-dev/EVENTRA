import logging
from datetime import datetime, timezone

logger = logging.getLogger("gather.seed")

INITIAL_EVENTS = [
    {
        "title": "TechFest 2026 \u2014 ZEAL Zibacar National Tech Summit",
        "description": "ZEAL Zibacar's premier national technology festival featuring breakthrough tech showcases, cloud computing keynotes, AI agent architecture sprints, and collegiate competitions judged by Pune tech leaders.",
        "category": "Tech",
        "date": "2026-12-05",
        "time": "10:00 AM \u2013 06:00 PM IST",
        "location": "ZEAL Zibacar \u2014 Chhatrapati Shivaji Maharaj Central Auditorium",
        "price": 200.0,
        "capacity": 300,
        "image_url": "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Code Clash 2026 \u2014 Algorithmic Hack Battle",
        "description": "High-stakes speed algorithmic coding arena at ZEAL Zibacar. Solve complex challenges in C++, Python, or Java with real-time leaderboard tracking and tech placement interview rounds.",
        "category": "Tech",
        "date": "2026-12-12",
        "time": "09:30 AM \u2013 02:30 PM IST",
        "location": "ZEAL Zibacar \u2014 Advanced MCA & Computer Computing Lab 3",
        "price": 100.0,
        "capacity": 80,
        "image_url": "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Cyber Security CTF & Red-Team Defense Workshop",
        "description": "Hands-on penetration testing, reverse engineering, web vulnerability assessment, and live Capture-The-Flag (CTF) tournament with industry mentors at ZEAL Zibacar.",
        "category": "Workshop",
        "date": "2026-12-18",
        "time": "02:00 PM \u2013 06:30 PM IST",
        "location": "ZEAL Zibacar \u2014 MBA Executive Seminar Hall B",
        "price": 150.0,
        "capacity": 60,
        "image_url": "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "AI Innovation Summit \u2014 Frontier Intelligence",
        "description": "Distinguished industry experts, MCA/MBA researchers, and tech pioneers explore generative models, physical AI robotics, and the enterprise frontiers of machine intelligence at ZEAL Zibacar.",
        "category": "Seminar",
        "date": "2027-01-09",
        "time": "11:00 AM \u2013 04:00 PM IST",
        "location": "ZEAL Zibacar \u2014 Executive Boardroom & Management Conclave Hall",
        "price": 250.0,
        "capacity": 200,
        "image_url": "https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "AURA 2026 \u2014 ZEAL Zibacar Cultural Gala & Symphony Night",
        "description": "An electric inter-collegiate cultural night at ZEAL Zibacar Amphitheatre: live indie fusion bands, classical symphony, contemporary dance showdowns, and celebrity star night.",
        "category": "Cultural",
        "date": "2026-12-22",
        "time": "06:00 PM \u2013 10:30 PM IST",
        "location": "ZEAL Zibacar \u2014 Central Open Air Amphitheatre & South Quad",
        "price": 50.0,
        "capacity": 500,
        "image_url": "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Inter-Collegiate Sports Mania 2027",
        "description": "ZEAL Zibacar's university sports championship covering cricket, football, basketball, badminton, table tennis, and athletics with official college trophies.",
        "category": "Sports",
        "date": "2027-01-16",
        "time": "08:00 AM \u2013 05:00 PM IST",
        "location": "ZEAL Zibacar \u2014 University Sports Arena & Main Turf Ground",
        "price": 80.0,
        "capacity": 400,
        "image_url": "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Campus Lens Photography & Framing Exhibition",
        "description": "Curated photography exhibition and framing contest capturing \"Raw Campus Geometry\" and \"Student Spirit\" across ZEAL Zibacar, evaluated by veteran photojournalists.",
        "category": "Art",
        "date": "2026-11-28",
        "time": "10:00 AM \u2013 04:00 PM IST",
        "location": "ZEAL Zibacar \u2014 Visual Arts & Photography Gallery",
        "price": 60.0,
        "capacity": 100,
        "image_url": "https://images.unsplash.com/photo-1452587925148-ce544e77e70d?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Founders Pitch & Student Venture Expo",
        "description": "Student startup demo day at ZEAL Zibacar. Pitch early-stage tech, SaaS, and management business prototypes to angel investors and venture capitalists for equity-free seed grants.",
        "category": "Business",
        "date": "2027-01-23",
        "time": "10:00 AM \u2013 03:30 PM IST",
        "location": "ZEAL Zibacar \u2014 Innovation & Startup Incubation Center (EDC Cell)",
        "price": 120.0,
        "capacity": 150,
        "image_url": "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Autonomous Drone Racing Grand Prix",
        "description": "High-speed obstacle navigation and computer-vision autonomous quadcopter racing through illuminated LED hoops at speeds up to 90 km/h at ZEAL Zibacar Complex.",
        "category": "Tech",
        "date": "2027-01-30",
        "time": "01:00 PM \u2013 06:00 PM IST",
        "location": "ZEAL Zibacar \u2014 Indoor Sports Complex Arena",
        "price": 180.0,
        "capacity": 120,
        "image_url": "https://images.unsplash.com/photo-1527977966376-1c8408f9f108?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Design Systems & Micro-Interactions Masterclass",
        "description": "Interactive front-end workshop at ZEAL Zibacar: construct enterprise Figma token pipelines, animate spring-physics micro-interactions in code, and build responsive UI libraries.",
        "category": "Workshop",
        "date": "2027-02-05",
        "time": "03:00 PM \u2013 07:00 PM IST",
        "location": "ZEAL Zibacar \u2014 Digital Design & Media Studio 4",
        "price": 90.0,
        "capacity": 50,
        "image_url": "https://images.unsplash.com/photo-1531403009284-440f080d1e12?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Battle of the Bands \u2014 Live Rock Extravaganza",
        "description": "12 collegiate bands clash live on the ZEAL Zibacar Quad concert stage with arena audio, pyrotechnics, and celebrity musician judges.",
        "category": "Cultural",
        "date": "2027-02-14",
        "time": "07:00 PM \u2013 11:00 PM IST",
        "location": "ZEAL Zibacar \u2014 South Quad Concert Stage",
        "price": 100.0,
        "capacity": 600,
        "image_url": "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Esports Collegiate LAN Championship",
        "description": "Official collegiate esports LAN battle: 5v5 tactical Valorant brackets and 1v1 FC26 tournaments on 240Hz tournament rigs with live shoutcasting at ZEAL Zibacar.",
        "category": "Sports",
        "date": "2027-02-20",
        "time": "10:00 AM \u2013 08:00 PM IST",
        "location": "ZEAL Zibacar \u2014 Multi-Purpose Hall & Gaming LAN Arena",
        "price": 150.0,
        "capacity": 250,
        "image_url": "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Annual Gathering IV: Grand University Gala & Alumni Conclave",
        "description": "ZEAL Zibacar's flagship 4-day annual tradition: Night 1 Alumni Conclave, Night 2 Academic Honors & Faculty Awards, Night 3 Theatrical Drama, Night 4 Grand Star Gala.",
        "category": "Cultural",
        "date": "2027-01-14",
        "time": "05:30 PM \u2013 10:30 PM IST",
        "location": "ZEAL Zibacar \u2014 Grand Central Quadrangle & Lawns",
        "price": 150.0,
        "capacity": 800,
        "image_url": "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Nexus 24/7 Workspace & Innovation Lab Pass",
        "description": "Round-the-clock student innovation access at ZEAL Zibacar: 120 workstations, 3D printing suites, IoT testing benches, gigabit WiFi, and team collaboration pods.",
        "category": "Workshop",
        "date": "2027-01-10",
        "time": "24/7 Round-The-Clock Access",
        "location": "ZEAL Zibacar \u2014 Nexus 24/7 Workspace & Innovation Lab",
        "price": 0.0,
        "capacity": 120,
        "image_url": "https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "MindSpark 2027 \u2014 National Robotics & AI Grand Prix",
        "description": "The iconic national robotics championship at ZEAL Zibacar: Robowars (heavyweight/featherweight), autonomous line-followers, obstacle bot navigation, and robo-soccer tournament with collegiate teams.",
        "category": "Tech",
        "date": "2027-02-26",
        "time": "09:00 AM \u2013 06:00 PM IST",
        "location": "ZEAL Zibacar \u2014 Robotics & AI Systems Arena",
        "price": 250.0,
        "capacity": 350,
        "image_url": "https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Tarang 2027 \u2014 Classical Fusion & Sufi Symphony Night",
        "description": "An evocative evening of classical Indian ragas, contemporary Sufi fusion, sitar-guitar duets, and meditative vocal performances under the stars at ZEAL Zibacar.",
        "category": "Cultural",
        "date": "2027-03-05",
        "time": "06:30 PM \u2013 10:30 PM IST",
        "location": "ZEAL Zibacar \u2014 Central Open Air Amphitheatre & South Quad",
        "price": 100.0,
        "capacity": 600,
        "image_url": "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "CyberShield \u2014 Collegiate Ethical Hacking & Red-Team CTF",
        "description": "Non-stop 24-hour jeopardy-style and attack-defense cyber tournament. Reverse-engineer binaries, break web protocols, exploit zero-days, and conquer root flags.",
        "category": "Tech",
        "date": "2027-03-12",
        "time": "10:00 AM \u2013 10:00 AM (24H IST)",
        "location": "ZEAL Zibacar \u2014 Advanced MCA & Computer Computing Lab 3",
        "price": 180.0,
        "capacity": 100,
        "image_url": "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Zibacar Premier League (ZPL) \u2014 Football & Futsal Derby",
        "description": "ZEAL Zibacar's inter-collegiate sports championship: premier 11v11 university soccer cup and high-octane 5v5 floodlit night futsal tournament with teams from 30+ colleges.",
        "category": "Sports",
        "date": "2027-03-18",
        "time": "08:00 AM \u2013 06:00 PM IST",
        "location": "ZEAL Zibacar \u2014 University Sports Arena & Main Turf Ground",
        "price": 120.0,
        "capacity": 450,
        "image_url": "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Generative AI & Autonomous Agent Architecture Bootcamp",
        "description": "Build production-grade multimodal agent workflows, vector search pipelines, local model quantization, and agentic tool-use loops guided by top AI research mentors.",
        "category": "Workshop",
        "date": "2027-03-24",
        "time": "11:00 AM \u2013 05:00 PM IST",
        "location": "ZEAL Zibacar \u2014 MBA Executive Seminar Hall B",
        "price": 200.0,
        "capacity": 75,
        "image_url": "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Rhythm Pulse \u2014 National Collegiate Western Dance Battle",
        "description": "Explosive choreography, locking, popping, breaking, and collegiate crew showdowns judged by renowned celebrity choreographers on ZEAL Zibacar's grand stage.",
        "category": "Cultural",
        "date": "2027-03-29",
        "time": "05:00 PM \u2013 10:00 PM IST",
        "location": "ZEAL Zibacar \u2014 Chhatrapati Shivaji Maharaj Central Auditorium",
        "price": 80.0,
        "capacity": 700,
        "image_url": "https://images.unsplash.com/photo-1547153760-18fc86324498?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Quantum Computing & Photonic Qubits Conclave",
        "description": "Exploring superconducting qubits, photonic quantum interconnects, quantum key distribution (QKD), and variational quantum algorithms with academic and industry pioneers.",
        "category": "Seminar",
        "date": "2027-04-03",
        "time": "10:30 AM \u2013 03:30 PM IST",
        "location": "ZEAL Zibacar \u2014 Executive Boardroom & Management Conclave Hall",
        "price": 150.0,
        "capacity": 120,
        "image_url": "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Formula Student & Electric Vehicle (EV) Racing Expo",
        "description": "Live rollout, dyno testing, and aerodynamic demonstration of custom-engineered collegiate electric Formula race cars, telemetry dashboards, and battery management tech.",
        "category": "Tech",
        "date": "2027-04-08",
        "time": "09:30 AM \u2013 05:30 PM IST",
        "location": "ZEAL Zibacar \u2014 Innovation & Startup Incubation Center (EDC Cell)",
        "price": 100.0,
        "capacity": 250,
        "image_url": "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Venture Catalyst: Shark Tank Campus Edition",
        "description": "Top 15 collegiate founder teams pitch live before marquee venture capital partners and angel investors for immediate term-sheet commitments, incubations, and cash grants.",
        "category": "Business",
        "date": "2027-04-14",
        "time": "11:00 AM \u2013 04:30 PM IST",
        "location": "ZEAL Zibacar \u2014 Innovation & Startup Incubation Center (EDC Cell)",
        "price": 150.0,
        "capacity": 180,
        "image_url": "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "National Collegiate Basketball & Volleyball Slam",
        "description": "High-intensity collegiate hoop and spike tournament: 24 university teams battling through knockout brackets with digital scoreboards and varsity scouts.",
        "category": "Sports",
        "date": "2027-04-19",
        "time": "08:30 AM \u2013 06:30 PM IST",
        "location": "ZEAL Zibacar \u2014 Indoor Sports Complex Arena",
        "price": 60.0,
        "capacity": 350,
        "image_url": "https://images.unsplash.com/photo-1546519638-68e109498ffc?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Full-Stack Rust & WebAssembly Systems Sprint",
        "description": "Zero-cost abstractions, memory safety without garbage collection, building blazing-fast microservices in Axum, and deploying WebAssembly modules directly into browser threads.",
        "category": "Workshop",
        "date": "2027-04-24",
        "time": "01:00 PM \u2013 06:00 PM IST",
        "location": "ZEAL Zibacar \u2014 Advanced MCA & Computer Computing Lab 3",
        "price": 120.0,
        "capacity": 60,
        "image_url": "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Kala-Kriti: Inter-University Photography & Short Film Fest",
        "description": "Grand showcase of student documentary shorts, street photography galleries, drone cinematography reels, and portrait art exhibitions evaluated by national film critics.",
        "category": "Art",
        "date": "2027-04-28",
        "time": "10:00 AM \u2013 04:30 PM IST",
        "location": "ZEAL Zibacar \u2014 Visual Arts & Photography Gallery",
        "price": 50.0,
        "capacity": 120,
        "image_url": "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "AeroFest: Drone Flight Obstacle & Airshow Derby",
        "description": "High-altitude payload dropping, precision GPS waypoint navigation, collision-avoidance aerial hurdles, and fixed-wing RC aircraft stunt showcases.",
        "category": "Tech",
        "date": "2027-05-03",
        "time": "10:00 AM \u2013 05:00 PM IST",
        "location": "ZEAL Zibacar \u2014 University Sports Arena & Main Turf Ground",
        "price": 160.0,
        "capacity": 200,
        "image_url": "https://images.unsplash.com/photo-1508614589041-895b88991e3e?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Kavya & Dastaan: National Spoken Word & Poetry Slam",
        "description": "Heartfelt verses, fiery slam poetry in Hindi, English, and Marathi, acoustic background scoring, and open-mic recitations by acclaimed collegiate poets and lyricists.",
        "category": "Cultural",
        "date": "2027-05-08",
        "time": "06:00 PM \u2013 09:30 PM IST",
        "location": "ZEAL Zibacar \u2014 Central Open Air Amphitheatre & South Quad",
        "price": 50.0,
        "capacity": 400,
        "image_url": "https://images.unsplash.com/photo-1455390582262-044cdead277a?w=800&auto=format&fit=crop&q=80"
    },
    {
        "title": "Regatta 2027: Annual Water Sports & Boat Festival",
        "description": "ZEAL Zibacar's signature water sports tradition: eight-man shell racing, kayaking sprints, and the spellbinding illuminated boat procession on the waterfront.",
        "category": "Sports",
        "date": "2027-05-15",
        "time": "04:00 PM \u2013 09:30 PM IST",
        "location": "ZEAL Zibacar \u2014 Historic Water Sports Club & Regatta Arena",
        "price": 100.0,
        "capacity": 1000,
        "image_url": "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800&auto=format&fit=crop&q=80"
    }
]

INITIAL_REGISTRATIONS = [
    {
        "name": "Sarah Chen",
        "email": "sarah.chen@example.com",
        "notes": "Interested in AI and distributed systems.",
    },
    {
        "name": "Marcus Vance",
        "email": "marcus.v@example.com",
        "notes": "Need access to workshop materials prior to session.",
    },
    {
        "name": "Elena Rostova",
        "email": "elena.design@example.org",
        "notes": "Accessibility advocate and UI lead.",
    },
]

def seed_database(db):
    """Populates initial events and sample registrations if collection is empty."""
    try:
        events_count = db.events.count_documents({})
        if events_count > 0:
            logger.info(f"[SEED] Database already has {events_count} events. Skipping seed.")
            return

        now_iso = datetime.now(timezone.utc).isoformat()
        inserted_events = []
        for item in INITIAL_EVENTS:
            doc = dict(item)
            doc["created_at"] = now_iso
            doc["registered_count"] = 0
            res = db.events.insert_one(doc)
            inserted_events.append(str(res.inserted_id))

        logger.info(f"[SEED] Seeded {len(inserted_events)} events into MongoDB.")

        # Seed sample registrations for the first two events
        if inserted_events:
            first_event_id = inserted_events[0]
            second_event_id = inserted_events[1] if len(inserted_events) > 1 else first_event_id

            db.registrations.insert_one({
                "event_id": first_event_id,
                "name": INITIAL_REGISTRATIONS[0]["name"],
                "email": INITIAL_REGISTRATIONS[0]["email"],
                "notes": INITIAL_REGISTRATIONS[0]["notes"],
                "registered_at": now_iso,
            })
            db.registrations.insert_one({
                "event_id": first_event_id,
                "name": INITIAL_REGISTRATIONS[1]["name"],
                "email": INITIAL_REGISTRATIONS[1]["email"],
                "notes": INITIAL_REGISTRATIONS[1]["notes"],
                "registered_at": now_iso,
            })

            from bson import ObjectId
            db.events.update_one(
                {"_id": ObjectId(first_event_id)},
                {"$set": {"registered_count": 2}}
            )

            db.registrations.insert_one({
                "event_id": second_event_id,
                "name": INITIAL_REGISTRATIONS[2]["name"],
                "email": INITIAL_REGISTRATIONS[2]["email"],
                "notes": INITIAL_REGISTRATIONS[2]["notes"],
                "registered_at": now_iso,
            })
            db.events.update_one(
                {"_id": ObjectId(second_event_id)},
                {"$set": {"registered_count": 1}}
            )

            logger.info("[SEED] Seeded initial registrations.")
    except Exception as exc:
        logger.warning(f"[SEED] Error during database seeding: {exc}")
