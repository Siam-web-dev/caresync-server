import { getDb, COLLECTIONS } from "../../config/db.js";

const PAID_VALUES = ["paid", "Paid"];

export async function getOperatorAnalytics(userId) {
  const db = getDb();
  const doctor = await db.collection(COLLECTIONS.DOCTOR_PROFILES).findOne({ userId });

  if (!doctor) {
    return {
      summary: {
        totalRevenue: 0,
        totalAppointments: 0,
        todayAppointments: 0,
        upcomingAppointments: 0,
        completedConsultations: 0,
        averageRating: 0,
        reviewCount: 0,
      },
      monthlyVolume: [],
      statusBreakdown: [],
    };
  }

  const doctorId = doctor._id.toString();
  const today = new Date().toISOString().slice(0, 10);

  const [revenueAgg, monthlyAgg, statusAgg, ratingsAgg, upcoming, todayCount] =
    await Promise.all([
      db
        .collection(COLLECTIONS.PAYMENTS)
        .aggregate([
          { $match: { doctorId, paymentStatus: { $in: PAID_VALUES } } },
          { $group: { _id: null, totalRevenue: { $sum: "$amount" }, paidCount: { $sum: 1 } } },
          { $project: { _id: 0, totalRevenue: 1, paidCount: 1 } },
        ])
        .toArray(),
      db
        .collection(COLLECTIONS.APPOINTMENTS)
        .aggregate([
          { $match: { doctorId } },
          {
            $group: {
              _id: { $substrCP: ["$appointmentDate", 0, 7] },
              appointments: { $sum: 1 },
              revenue: {
                $sum: {
                  $cond: [{ $in: ["$paymentStatus", PAID_VALUES] }, "$consultationFee", 0],
                },
              },
            },
          },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, month: "$_id", appointments: 1, revenue: 1 } },
        ])
        .toArray(),
      db
        .collection(COLLECTIONS.APPOINTMENTS)
        .aggregate([
          { $match: { doctorId } },
          { $group: { _id: "$appointmentStatus", count: { $sum: 1 } } },
          { $project: { _id: 0, status: "$_id", count: 1 } },
        ])
        .toArray(),
      db
        .collection(COLLECTIONS.REVIEWS)
        .aggregate([
          { $match: { doctorId } },
          { $group: { _id: null, averageRating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
          { $project: { _id: 0, averageRating: { $round: ["$averageRating", 1] }, reviewCount: 1 } },
        ])
        .toArray(),
      db.collection(COLLECTIONS.APPOINTMENTS).countDocuments({
        doctorId,
        appointmentDate: { $gte: today },
        appointmentStatus: { $in: ["Pending", "Confirmed", "In-Progress"] },
      }),
      db.collection(COLLECTIONS.APPOINTMENTS).countDocuments({
        doctorId,
        appointmentDate: today,
        appointmentStatus: { $ne: "Cancelled" },
      }),
    ]);

  const statusMap = new Map(statusAgg.map((s) => [s.status, s.count]));
  const totalAppointments = statusAgg.reduce((sum, s) => sum + s.count, 0);

  return {
    summary: {
      totalRevenue: revenueAgg[0]?.totalRevenue || 0,
      totalAppointments,
      todayAppointments: todayCount,
      upcomingAppointments: upcoming,
      completedConsultations: statusMap.get("Completed") || 0,
      averageRating: ratingsAgg[0]?.averageRating ?? doctor.rating ?? 0,
      reviewCount: ratingsAgg[0]?.reviewCount ?? doctor.reviewCount ?? 0,
    },
    monthlyVolume: monthlyAgg,
    statusBreakdown: statusAgg,
  };
}

export async function getAdminAnalytics() {
  const db = getDb();
  const [
    totalUsers,
    totalDoctors,
    verifiedDoctors,
    pendingDoctors,
    totalAppointments,
    activeAppointments,
    revenueAgg,
    monthlyBookings,
    topSpecialties,
    recentAppointments,
  ] = await Promise.all([
    db.collection(COLLECTIONS.USERS).countDocuments(),
    db.collection(COLLECTIONS.DOCTOR_PROFILES).countDocuments(),
    db.collection(COLLECTIONS.DOCTOR_PROFILES).countDocuments({ verificationStatus: "verified" }),
    db.collection(COLLECTIONS.DOCTOR_PROFILES).countDocuments({ verificationStatus: "pending" }),
    db.collection(COLLECTIONS.APPOINTMENTS).countDocuments(),
    db.collection(COLLECTIONS.APPOINTMENTS).countDocuments({
      appointmentStatus: { $in: ["Pending", "Confirmed", "In-Progress"] },
    }),
    db
      .collection(COLLECTIONS.PAYMENTS)
      .aggregate([
        { $match: { paymentStatus: { $in: PAID_VALUES } } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: "$amount" },
            totalPaidTransactions: { $sum: 1 },
          },
        },
        { $project: { _id: 0, totalRevenue: 1, totalPaidTransactions: 1 } },
      ])
      .toArray(),
    db
      .collection(COLLECTIONS.APPOINTMENTS)
      .aggregate([
        {
          $group: {
            _id: { $substrCP: ["$appointmentDate", 0, 7] },
            bookings: { $sum: 1 },
            revenue: {
              $sum: {
                $cond: [{ $in: ["$paymentStatus", PAID_VALUES] }, "$consultationFee", 0],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, month: "$_id", bookings: 1, revenue: 1 } },
      ])
      .toArray(),
    db
      .collection(COLLECTIONS.DOCTOR_PROFILES)
      .aggregate([
        { $match: { verificationStatus: "verified" } },
        { $group: { _id: "$departmentName", doctors: { $sum: 1 } } },
        { $sort: { doctors: -1 } },
        { $limit: 6 },
        { $project: { _id: 0, department: "$_id", doctors: 1 } },
      ])
      .toArray(),
    db
      .collection(COLLECTIONS.APPOINTMENTS)
      .find()
      .sort({ createdAt: -1 })
      .limit(5)
      .project({ patientName: 1, doctorName: 1, appointmentStatus: 1, createdAt: 1, paymentStatus: 1 })
      .toArray(),
  ]);

  return {
    summary: {
      totalUsers,
      totalDoctors,
      verifiedDoctors,
      pendingDoctors,
      totalAppointments,
      activeAppointments,
      totalRevenue: revenueAgg[0]?.totalRevenue || 0,
      totalPaidTransactions: revenueAgg[0]?.totalPaidTransactions || 0,
    },
    monthlyBookings,
    topSpecialties,
    recentActivity: recentAppointments.map((a) => ({
      _id: a._id.toString(),
      patientName: a.patientName,
      doctorName: a.doctorName,
      status: a.appointmentStatus,
      paymentStatus: a.paymentStatus,
      createdAt: a.createdAt,
    })),
  };
}
