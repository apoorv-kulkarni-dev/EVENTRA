const bcrypt = require('bcrypt');
const User = require('../models/User');
const Event = require('../models/Event');
const Booking = require('../models/Booking');
const { CAMPUS_EVENTS_SEED } = require('./campusEventsSeed');
const { supabaseAdmin, isSupabaseAdminConfigured } = require('./supabaseClient');

const seedDatabase = async () => {
  try {
    let owner = await User.findOne({ email: { $in: ['apoorvkulkarni57@gmail.com', 'cr7@zibacar.in'] } });
    if (!owner) {
      const hashedPassword = await bcrypt.hash('123456', 10);
      owner = await User.create({
        name: 'Apoorv Kulkarni',
        email: 'apoorvkulkarni57@gmail.com',
        password: hashedPassword,
        role: 'owner',
        roll: 'FAC-OWNER',
        dept: 'ZEAL Zibacar Organizing Lead',
        phone: '+91 98220 00007'
      });
      console.log('[SEED] Owner user initialized: apoorvkulkarni57@gmail.com');
    }

    let student = await User.findOne({ email: 'student@zibacar.in' });
    if (!student) {
      const studentPassword = await bcrypt.hash('student123', 10);
      student = await User.create({
        name: 'Aarav Deshmukh',
        email: 'student@zibacar.in',
        password: studentPassword,
        role: 'user',
        roll: '24MCA105',
        dept: 'MCA Department',
        phone: '+91 98765 43210'
      });
      console.log('[SEED] Demo student user initialized: student@zibacar.in / student123');
    }

    const count = await Event.countDocuments();
    if (count === 0) {
      const eventsWithCreator = CAMPUS_EVENTS_SEED.map(ev => ({
        ...ev,
        createdBy: owner._id
      }));
      const createdEvents = await Event.insertMany(eventsWithCreator);
      console.log(`[SEED] Successfully seeded ${createdEvents.length} official ZEAL Zibacar campus events`);

      const firstEvent = createdEvents[0];
      await Booking.create({
        event: firstEvent._id,
        user: student._id,
        userName: student.name,
        userEmail: student.email,
        userRoll: student.roll,
        userDept: student.dept,
        userPhone: student.phone,
        passCode: `PASS-EVNT-1-9812-01`,
        checkedIn: false
      });
      console.log('[SEED] Initial student verified booking pass created');
    }
  } catch (err) {
    console.warn('[SEED] Note during MongoDB seeding:', err.message);
  }
};

const seedSupabase = async () => {
  if (!isSupabaseAdminConfigured || !supabaseAdmin) return;
  try {
    const { count, error } = await supabaseAdmin
      .from('events')
      .select('id', { count: 'exact', head: true });

    if (error) {
      const errDetail = error.message || error.details || error.code || JSON.stringify(error);
      console.warn('[Supabase Seed] Could not inspect events table:', errDetail);
      return;
    }

    if (count === 0) {
      const { error: insertErr } = await supabaseAdmin
        .from('events')
        .insert(CAMPUS_EVENTS_SEED);

      if (insertErr) {
        console.warn('[Supabase Seed] Event seed warning:', insertErr.message);
      } else {
        console.log(`[Supabase Seed] Seeded ${CAMPUS_EVENTS_SEED.length} official ZEAL Zibacar events into Supabase`);
      }
    }
  } catch (err) {
    console.warn('[Supabase Seed] Exception:', err.message);
  }
};

module.exports = { seedDatabase, seedSupabase };
