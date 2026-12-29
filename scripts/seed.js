import crypto from "crypto";
import { ObjectId } from "mongodb";
import { connectDb, ensureIndexes, closeDb, COLLECTIONS } from "../src/config/db.js";

// Matches Better Auth's exact scrypt format (16-byte hex salt : 64-byte hex key)
function hashBetterAuthPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");
    crypto.scrypt(
      password.normalize("NFKC"),
      salt,
      64,
      { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 },
      (err, derivedKey) => {
        if (err) return reject(err);
        resolve(`${salt}:${derivedKey.toString("hex")}`);
      }
    );
  });
}

function futureDate(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

async function upsertAuthUser(db, { name, email, password, role, image = "", phone = "" }) {
  const users = db.collection(COLLECTIONS.USERS);
  const accounts = db.collection("account");
  const normalizedEmail = email.toLowerCase();
  const now = new Date();

  let user = await users.findOne({ email: normalizedEmail });
  if (!user) {
    const newId = new ObjectId();
    await users.insertOne({
      _id: newId,
      name,
      email: normalizedEmail,
      emailVerified: true,
      image,
      role,
      status: "active",
      phone,
      bio: "",
      address: "Dhaka, Bangladesh",
      createdAt: now,
      updatedAt: now,
    });
    user = await users.findOne({ _id: newId });
  } else {
    await users.updateOne(
      { _id: user._id },
      { $set: { role, status: "active", updatedAt: now } }
    );
  }

  const userIdStr = user._id.toString();
  const existingAccount = await accounts.findOne({
    userId: user._id,
    providerId: "credential",
  });
  if (!existingAccount) {
    const passwordHash = await hashBetterAuthPassword(password);
    await accounts.insertOne({
      accountId: userIdStr,
      providerId: "credential",
      userId: user._id,
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    });
  }

  return user;
}

async function seed() {
  const db = await connectDb();
  await ensureIndexes();
  const now = new Date();

  console.log("Seeding CareSync database...");

  // 1. Departments
  const deptData = [
    { name: "Cardiology", slug: "cardiology", icon: "HeartPulse", description: "Comprehensive heart, vascular, and preventive cardiac care." },
    { name: "Neurology", slug: "neurology", icon: "Brain", description: "Diagnosis and care for brain, spine, migraine, and nerve conditions." },
    { name: "Pediatrics", slug: "pediatrics", icon: "Baby", description: "Dedicated preventive and acute care for infants, children, and teens." },
    { name: "Dermatology", slug: "dermatology", icon: "Sparkles", description: "Medical skin, hair, allergy, and cosmetic dermatology." },
    { name: "Orthopedics", slug: "orthopedics", icon: "Bone", description: "Bone, joint, sports injury, and mobility rehabilitation care." },
    { name: "General Medicine", slug: "general-medicine", icon: "Stethoscope", description: "Primary care, fever, chronic disease, and preventive checkups." },
    { name: "Gynaecology", slug: "gynaecology", icon: "Heart", description: "Women's health, prenatal guidance, and hormonal care." },
    { name: "ENT", slug: "ent", icon: "Ear", description: "Specialized ear, nose, throat, sinus, and hearing consultations." },
  ];

  const deptMap = {};
  for (const dept of deptData) {
    await db.collection(COLLECTIONS.DEPARTMENTS).updateOne(
      { slug: dept.slug },
      { $setOnInsert: { ...dept, image: "", createdAt: now, updatedAt: now } },
      { upsert: true }
    );
    const saved = await db.collection(COLLECTIONS.DEPARTMENTS).findOne({ slug: dept.slug });
    deptMap[dept.slug] = saved;
  }

  // 2. Clinics
  const clinicData = [
    { name: "CareSync Flagship Medical Center", city: "Dhaka", address: "House 24, Road 11, Banani, Dhaka", phone: "+880 1234 567890", hours: "8:00 AM – 10:00 PM" },
    { name: "CareSync Dhanmondi Specialty Clinic", city: "Dhaka", address: "Plot 12, Satmasjid Road, Dhanmondi, Dhaka", phone: "+880 1234 567891", hours: "9:00 AM – 9:00 PM" },
    { name: "CareSync Agrabad Heart & Care", city: "Chattogram", address: "45 Sheikh Mujib Road, Agrabad, Chattogram", phone: "+880 1234 567892", hours: "9:00 AM – 8:30 PM" },
  ];

  const clinics = [];
  for (const c of clinicData) {
    await db.collection(COLLECTIONS.CLINICS).updateOne(
      { name: c.name },
      { $setOnInsert: { ...c, createdAt: now, updatedAt: now } },
      { upsert: true }
    );
    clinics.push(await db.collection(COLLECTIONS.CLINICS).findOne({ name: c.name }));
  }

  // 3. Assignment Admin + Demo Doctor + Demo Patient
  await upsertAuthUser(db, {
    name: "CareSync Admin",
    email: "admin@caresync.com",
    password: "Admin@1234",
    role: "admin",
    phone: "+880 1700 000001",
  });

  const demoPatient = await upsertAuthUser(db, {
    name: "Siam Rahman",
    email: "patient@caresync.com",
    password: "Patient@1234",
    role: "user",
    phone: "+880 1700 000002",
  });

  // 4. Doctors (6 verified + 1 pending application for admin verification demo)
  const doctorsSeed = [
    {
      name: "Dr. Sarah Ahmed",
      email: "dr.sarah@caresync.com",
      deptSlug: "cardiology",
      specialization: "Cardiologist",
      qualifications: "MBBS, MD (Cardiology), FCPS",
      experienceYears: 12,
      registrationNumber: "BMDC-A-48210",
      clinicIdx: 0,
      location: "Dhaka",
      consultationFee: 1200,
      consultationModes: ["Online", "In-Person"],
      biography: "Senior consultant cardiologist specializing in preventive heart care, hypertension, and echocardiography with over 12 years of clinical experience.",
      verificationStatus: "verified",
      rating: 4.9,
      reviewCount: 28,
      avatar: "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=400&h=400&fit=crop&crop=faces",
    },
    {
      name: "Dr. Rahim Uddin",
      email: "dr.rahim@caresync.com",
      deptSlug: "neurology",
      specialization: "Neurologist",
      qualifications: "MBBS, FCPS, MD (Neurology)",
      experienceYears: 10,
      registrationNumber: "BMDC-A-51204",
      clinicIdx: 1,
      location: "Dhaka",
      consultationFee: 1500,
      consultationModes: ["Online", "In-Person"],
      biography: "Clinical neurologist focusing on migraine management, stroke rehabilitation, neuropathy, and sleep disorders.",
      verificationStatus: "verified",
      rating: 4.8,
      reviewCount: 19,
      avatar: "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=400&h=400&fit=crop&crop=faces",
    },
    {
      name: "Dr. Ayesha Khan",
      email: "dr.ayesha@caresync.com",
      deptSlug: "pediatrics",
      specialization: "Pediatrician",
      qualifications: "MBBS, DCH, FCPS (Pediatrics)",
      experienceYears: 9,
      registrationNumber: "BMDC-A-54991",
      clinicIdx: 0,
      location: "Dhaka",
      consultationFee: 1000,
      consultationModes: ["Online", "In-Person"],
      biography: "Compassionate child specialist dedicated to newborn wellness, immunization counseling, and pediatric respiratory care.",
      verificationStatus: "verified",
      rating: 4.8,
      reviewCount: 22,
      avatar: "https://images.unsplash.com/photo-1594824476967-48c8b964273f?w=400&h=400&fit=crop&crop=faces",
    },
    {
      name: "Dr. Tanvir Hasan",
      email: "dr.tanvir@caresync.com",
      deptSlug: "dermatology",
      specialization: "Dermatologist",
      qualifications: "MBBS, DDV (Dhaka Medical College)",
      experienceYears: 7,
      registrationNumber: "BMDC-A-61042",
      clinicIdx: 1,
      location: "Dhaka",
      consultationFee: 1100,
      consultationModes: ["Online", "In-Person"],
      biography: "Specialized in clinical skin care, eczema, acne management, hair loss therapy, and evidence-based dermatologic treatments.",
      verificationStatus: "verified",
      rating: 4.9,
      reviewCount: 18,
      avatar: "https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=400&h=400&fit=crop&crop=faces",
    },
    {
      name: "Dr. Nusrat Jahan",
      email: "dr.nusrat@caresync.com",
      deptSlug: "gynaecology",
      specialization: "Gynecologist",
      qualifications: "MBBS, MS (OBGYN), FCPS",
      experienceYears: 11,
      registrationNumber: "BMDC-A-49773",
      clinicIdx: 2,
      location: "Chattogram",
      consultationFee: 1300,
      consultationModes: ["Online", "In-Person"],
      biography: "Experienced women's health specialist offering prenatal care, reproductive counseling, and minimally invasive gynecology.",
      verificationStatus: "verified",
      rating: 4.7,
      reviewCount: 15,
      avatar: "https://images.unsplash.com/photo-1651008376811-b90baee60c1f?w=400&h=400&fit=crop&crop=faces",
    },
    {
      name: "Dr. Faisal Islam",
      email: "dr.faisal@caresync.com",
      deptSlug: "general-medicine",
      specialization: "General Physician",
      qualifications: "MBBS, BCS (Health), FCPS (Medicine)",
      experienceYears: 8,
      registrationNumber: "BMDC-A-58821",
      clinicIdx: 0,
      location: "Dhaka",
      consultationFee: 800,
      consultationModes: ["Online", "In-Person"],
      biography: "Trusted primary care physician managing diabetes, seasonal infections, thyroid disorders, and holistic preventive health.",
      verificationStatus: "verified",
      rating: 4.6,
      reviewCount: 16,
      avatar: "https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=400&h=400&fit=crop&crop=faces",
    },
    {
      name: "Dr. Kamal Chowdhury",
      email: "dr.kamal@caresync.com",
      deptSlug: "orthopedics",
      specialization: "Orthopedic Surgeon",
      qualifications: "MBBS, MS (Orthopedics)",
      experienceYears: 6,
      registrationNumber: "BMDC-A-67215",
      clinicIdx: 2,
      location: "Chattogram",
      consultationFee: 1400,
      consultationModes: ["In-Person"],
      biography: "Applicant orthopedic specialist focused on sports injuries, joint preservation, and trauma recovery.",
      verificationStatus: "pending",
      rating: 0,
      reviewCount: 0,
      avatar: "https://images.unsplash.com/photo-1582750433449-648ed127bb54?w=400&h=400&fit=crop&crop=faces",
    },
  ];

  const doctorProfiles = [];
  for (const d of doctorsSeed) {
    const authUser = await upsertAuthUser(db, {
      name: d.name,
      email: d.email,
      password: "Doctor@1234",
      role: "operator",
      image: d.avatar,
    });
    const dept = deptMap[d.deptSlug];
    const clinic = clinics[d.clinicIdx];
    const userId = authUser._id.toString();

    await db.collection(COLLECTIONS.DOCTOR_PROFILES).updateOne(
      { userId },
      {
        $setOnInsert: {
          userId,
          fullName: d.name,
          email: d.email,
          avatar: d.avatar,
          departmentId: dept._id.toString(),
          departmentName: dept.name,
          specialization: d.specialization,
          qualifications: d.qualifications,
          experienceYears: d.experienceYears,
          registrationNumber: d.registrationNumber,
          clinicId: clinic._id.toString(),
          clinicName: clinic.name,
          location: d.location,
          consultationFee: d.consultationFee,
          consultationModes: d.consultationModes,
          biography: d.biography,
          verificationStatus: d.verificationStatus,
          rejectionReason: "",
          rating: d.rating,
          reviewCount: d.reviewCount,
          licenseDocumentUrl: "",
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
    const savedDoc = await db.collection(COLLECTIONS.DOCTOR_PROFILES).findOne({ userId });
    doctorProfiles.push(savedDoc);
  }

  // 5. Upcoming Available Slots for verified doctors
  const times = [
    ["09:00", "09:30"],
    ["10:00", "10:30"],
    ["11:00", "11:30"],
    ["14:00", "14:30"],
    ["15:00", "15:30"],
    ["16:00", "16:30"],
  ];

  for (const doc of doctorProfiles.filter((d) => d.verificationStatus === "verified")) {
    for (let day = 1; day <= 4; day++) {
      const date = futureDate(day);
      for (const [startTime, endTime] of times) {
        await db.collection(COLLECTIONS.SLOTS).updateOne(
          { doctorId: doc._id.toString(), date, startTime },
          {
            $setOnInsert: {
              doctorId: doc._id.toString(),
              doctorName: doc.fullName,
              clinicId: doc.clinicId,
              clinicName: doc.clinicName,
              date,
              startTime,
              endTime,
              consultationFee: doc.consultationFee,
              consultationMode: startTime < "13:00" ? "Online" : "In-Person",
              status: "Available",
              createdAt: now,
              updatedAt: now,
            },
          },
          { upsert: true }
        );
      }
    }
  }

  // 6. Demo Completed Appointment, Paid Transaction, Prescription & Review (idempotent)
  const existingDemoPayment = await db
    .collection(COLLECTIONS.PAYMENTS)
    .findOne({ transactionId: "CS-DEMO-PAID-001" });

  if (!existingDemoPayment && doctorProfiles[0]) {
    const doc = doctorProfiles[0];
    const pastDate = futureDate(-5);
    const demoSlotId = `demo-slot-${pastDate}`;
    const aptRes = await db.collection(COLLECTIONS.APPOINTMENTS).insertOne({
      patientId: demoPatient._id.toString(),
      patientName: demoPatient.name,
      patientEmail: demoPatient.email,
      doctorId: doc._id.toString(),
      doctorUserId: doc.userId,
      doctorName: doc.fullName,
      doctorAvatar: doc.avatar,
      departmentName: doc.departmentName,
      doctorRegistrationNumber: doc.registrationNumber,
      clinicName: doc.clinicName,
      slotId: demoSlotId,
      appointmentDate: pastDate,
      startTime: "10:00",
      endTime: "10:30",
      consultationMode: "Online",
      consultationFee: doc.consultationFee,
      symptoms: "Mild chest tightness after exercise, routine cardiac checkup.",
      appointmentStatus: "Completed",
      paymentStatus: "Paid",
      transactionId: "CS-DEMO-PAID-001",
      attendance: "Present",
      consultationNotes: "Vitals stable. Advised ECG screening and regular aerobic walking.",
      createdAt: new Date(Date.now() - 5 * 86400000),
      updatedAt: now,
    });

    await db.collection(COLLECTIONS.PAYMENTS).insertOne({
      appointmentId: aptRes.insertedId.toString(),
      patientId: demoPatient._id.toString(),
      patientName: demoPatient.name,
      patientEmail: demoPatient.email,
      doctorId: doc._id.toString(),
      doctorName: doc.fullName,
      transactionId: "CS-DEMO-PAID-001",
      gatewayReference: "DEMO-VAL-001",
      amount: doc.consultationFee,
      currency: "BDT",
      paymentStatus: "Paid",
      createdAt: new Date(Date.now() - 5 * 86400000),
      verifiedAt: new Date(Date.now() - 5 * 86400000),
      updatedAt: now,
    });

    await db.collection(COLLECTIONS.PRESCRIPTIONS).insertOne({
      appointmentId: aptRes.insertedId.toString(),
      patientId: demoPatient._id.toString(),
      patientName: demoPatient.name,
      doctorId: doc._id.toString(),
      doctorUserId: doc.userId,
      doctorName: doc.fullName,
      registrationNumber: doc.registrationNumber,
      departmentName: doc.departmentName,
      diagnosis: "Preventive Cardiac Evaluation (Demo Record)",
      medicines: [
        { name: "Omega-3 Softgel", dosage: "1000 mg", frequency: "Once daily", duration: "30 days" },
        { name: "Vitamin D3", dosage: "2000 IU", frequency: "Once daily after lunch", duration: "30 days" },
      ],
      advice: "Walk 30 minutes daily, reduce sodium intake, and monitor resting blood pressure weekly.",
      followUpDate: futureDate(25),
      prescribedAt: new Date(Date.now() - 5 * 86400000),
      updatedAt: now,
    });

    await db.collection(COLLECTIONS.REVIEWS).insertOne({
      doctorId: doc._id.toString(),
      patientId: demoPatient._id.toString(),
      patientName: demoPatient.name,
      appointmentId: aptRes.insertedId.toString(),
      rating: 5,
      comment: "Very attentive and clear explanation. Smooth online consultation experience!",
      createdAt: now,
    });
  }

  console.log("Seed completed successfully!");
  console.log("Demo accounts:");
  console.log("  Admin   : admin@caresync.com");
  console.log("  Doctor  : dr.sarah@caresync.com");
  console.log("  Patient : patient@caresync.com");
  await closeDb();
}

seed().catch(async (err) => {
  console.error("Seed failed:", err.message);
  await closeDb();
  process.exit(1);
});
