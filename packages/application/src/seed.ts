import { hashPassword } from '@hospitalos/auth';
import {
  DEFAULT_SUPERVISOR_PERMISSIONS,
  ROLE_DEFAULT_PERMISSIONS,
  generateId,
  utcNow,
} from '@hospitalos/domain';
import type { HospitalOSService } from './hospital-service.js';

export async function seedDatabase(service: HospitalOSService): Promise<void> {
  const db = service.db;
  const existingPlans = await db.queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM subscription_plans');
  if (Number(existingPlans?.cnt ?? 0) > 0) return;

  const now = utcNow();

  // 1. Subscription Plans
  const planBasicId = 'plan-basic';
  const planProId = 'plan-professional';
  const planEntId = 'plan-enterprise';

  const plans = [
    [planBasicId, 'basic', 'Basic', 'Hospital website, doctor profiles, services and contact forms.', 2999, 29990, 512, 15, 30, 6, 0, 0, 0, 0],
    [planProId, 'professional', 'Professional', 'Adds appointment booking, doctor availability, pricing, certificates & custom branding.', 6999, 69990, 2048, 50, 120, 20, 0, 1, 1, 1],
    [planEntId, 'enterprise', 'Enterprise', 'Custom domains, advanced audit reports, additional storage, full roles & priority support.', 14999, 149990, 10240, 250, 500, 100, 1, 1, 1, 1],
  ];

  for (const p of plans) {
    await db.execute(
      `INSERT INTO subscription_plans (
        id, code, name, description, price_monthly_inr, price_yearly_inr,
        storage_quota_mb, max_doctors, max_services, max_staff,
        custom_domain_enabled, appointments_enabled, analytics_enabled, approval_workflow_enabled,
        is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [...p, now, now]
    );
  }

  // 2. Platform Super Admin
  const superAdminId = 'user-super-admin';
  const superAdminHash = await hashPassword('SuperAdmin@2026!');
  await db.execute(
    `INSERT INTO users (id, tenant_id, email, password_hash, full_name, phone, role, supervisor_slot, permissions_json, status, created_at, updated_at)
     VALUES (?, NULL, ?, ?, ?, ?, 'platform_super_admin', NULL, ?, 'active', ?, ?)`,
    [
      superAdminId,
      'superadmin@hospitalos.com',
      superAdminHash,
      'Ananya Rao (Platform Owner)',
      '+91 98000 00001',
      JSON.stringify(ROLE_DEFAULT_PERMISSIONS.platform_super_admin),
      now,
      now,
    ]
  );

  // Helper hashes
  const adminHash = await hashPassword('Admin@2026!');
  const supHash = await hashPassword('Supervisor@2026!');

  // 3. TENANT 1: Aurelia Multispeciality Hospital (Bengaluru)
  const t1Id = 'tenant-aurelia-care';
  await db.execute(
    `INSERT INTO tenants (
      id, slug, name, legal_name, tagline, description, registration_number,
      primary_domain, subdomain, status, plan_id, timezone, currency, approval_mode,
      storage_quota_mb, show_prices_publicly, phone, emergency_phone, email,
      address, city, state, pincode, country, working_hours,
      seo_defaults_json, vision, mission, founded_year, bed_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 'Asia/Kolkata', 'INR', 'hybrid', 10240, 1, ?, ?, ?, ?, ?, ?, ?, 'India', ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      t1Id,
      'aurelia-care',
      'Aurelia Multispeciality Hospital',
      'Aurelia Healthcare Pvt. Ltd.',
      'Compassionate Precision Medicine, Every Single Day.',
      'NABH-accredited 350-bed tertiary care hospital in Bengaluru combining evidence-based clinical excellence with warm, patient-first hospitality.',
      'KA/BLR/HOSP/2018/04921',
      'www.aureliacare.example',
      'aurelia-care',
      planEntId,
      '+91 80 4123 9000',
      '+91 80 4123 9108',
      'care@aurelia.hospital',
      '100 Feet Road, Indiranagar',
      'Bengaluru',
      'Karnataka',
      '560038',
      'Open 24×7 | OPD: Mon–Sat 8:00 AM – 8:00 PM',
      JSON.stringify({
        metaTitle: 'Aurelia Multispeciality Hospital | Bengaluru',
        metaDescription: 'Book appointments with leading cardiologists, neurologists, orthopedists and pediatricians at Aurelia Hospital.',
        keywords: ['hospital bengaluru', 'NABH hospital', 'cardiology', 'orthopedics', 'book doctor online'],
      }),
      'To be India’s most trusted neighborhood tertiary hospital defined by clinical transparency and zero-compromise patient safety.',
      'Deliver accessible, protocol-driven healthcare powered by multidisciplinary specialists and ethical pricing.',
      2011,
      350,
      now,
      now,
    ]
  );

  await db.execute(
    `INSERT INTO theme_configs (
      id, tenant_id, preset_name, primary_color, secondary_color, accent_color,
      background_color, surface_color, text_color, font_heading, font_body,
      border_radius, color_mode, animation_intensity, hero_layout, header_style,
      is_draft, version_number, published_at, updated_at
    ) VALUES (?, ?, 'Clinical Calm Teal', '#0F766E', '#0E7490', '#0EA5E9', '#F8FAFC', '#FFFFFF', '#0F172A', 'Plus Jakarta Sans', 'Inter', '14px', 'light', 'balanced', 'split', 'clean', 0, 1, ?, ?)`,
    [generateId(), t1Id, now, now]
  );

  // Tenant 1 Users (1 Admin + strictly 2 Supervisors)
  const t1AdminId = 'user-aurelia-admin';
  const t1Sup1Id = 'user-aurelia-sup1';
  const t1Sup2Id = 'user-aurelia-sup2';
  await db.execute(
    `INSERT INTO users (id, tenant_id, email, password_hash, full_name, phone, role, supervisor_slot, permissions_json, status, created_at, updated_at)
     VALUES (?, ?, 'admin@aurelia.hospital', ?, 'Dr. Vikramaditya Menon', '+91 98450 11001', 'hospital_admin', NULL, ?, 'active', ?, ?)`,
    [t1AdminId, t1Id, adminHash, JSON.stringify(ROLE_DEFAULT_PERMISSIONS.hospital_admin), now, now]
  );
  await db.execute(
    `INSERT INTO users (id, tenant_id, email, password_hash, full_name, phone, role, supervisor_slot, permissions_json, status, created_at, updated_at)
     VALUES (?, ?, 'sup1@aurelia.hospital', ?, 'Priya Nair (Supervisor 1)', '+91 98450 11002', 'supervisor_1', 1, ?, 'active', ?, ?)`,
    [t1Sup1Id, t1Id, supHash, JSON.stringify([...DEFAULT_SUPERVISOR_PERMISSIONS, 'pricing.edit']), now, now]
  );
  await db.execute(
    `INSERT INTO users (id, tenant_id, email, password_hash, full_name, phone, role, supervisor_slot, permissions_json, status, created_at, updated_at)
     VALUES (?, ?, 'sup2@aurelia.hospital', ?, 'Karthik Subramanian (Supervisor 2)', '+91 98450 11003', 'supervisor_2', 2, ?, 'active', ?, ?)`,
    [t1Sup2Id, t1Id, supHash, JSON.stringify(DEFAULT_SUPERVISOR_PERMISSIONS), now, now]
  );

  // Tenant 1 Departments
  const deptCardio = 'dept-aurelia-cardio';
  const deptNeuro = 'dept-aurelia-neuro';
  const deptOrtho = 'dept-aurelia-ortho';
  const deptPedia = 'dept-aurelia-pedia';
  const t1Depts = [
    [deptCardio, 'Cardiology', 'cardiology', 'Comprehensive interventional and preventive heart care with 24×7 cath lab.', 'HeartPulse', 'Dr. Arvind Krishnan', 1],
    [deptNeuro, 'Neurology', 'neurology', 'Advanced stroke care, epilepsy clinics, and minimally invasive neuro-diagnostics.', 'Brain', 'Dr. Meera Deshmukh', 2],
    [deptOrtho, 'Orthopedics', 'orthopedics', 'Robotic joint replacement, sports injury rehabilitation, and spine surgery.', 'Bone', 'Dr. Siddharth Patel', 3],
    [deptPedia, 'Pediatrics', 'pediatrics', 'Newborn NICU, immunization clinics, and adolescent wellness programs.', 'Baby', 'Dr. Kavitha Iyer', 4],
  ];
  for (const d of t1Depts) {
    await db.execute(
      `INSERT INTO departments (id, tenant_id, name, slug, description, icon, head_doctor_name, display_order, is_active, approval_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'published', ?, ?)`,
      [d[0], t1Id, d[1], d[2], d[3], d[4], d[5], d[6], now, now]
    );
  }

  // Tenant 1 Doctors + Schedules
  const doc1 = 'doc-aurelia-arvind';
  const doc2 = 'doc-aurelia-meera';
  const doc3 = 'doc-aurelia-siddharth';
  const doc4 = 'doc-aurelia-kavitha';
  const t1Doctors = [
    [doc1, deptCardio, 'Dr. Arvind Krishnan', 'dr-arvind-krishnan', 'Senior Consultant & HOD', 'MD, DM (Cardiology), FACC', 'KMC-58214', 'Interventional Cardiology', 'Complex Angioplasty & Structural Heart', 19, '["English","Hindi","Tamil","Kannada"]', 'Pioneering interventional cardiologist with over 8,500 successful angioplasties and preventive heart care protocols.', '["Coronary Angioplasty","Echocardiography","Preventive Cardiology"]', '["Best Cardiologist Karnataka 2024","FACC Fellowship"]', 1200, 700, 900, 1],
    [doc2, deptNeuro, 'Dr. Meera Deshmukh', 'dr-meera-deshmukh', 'Lead Neurologist', 'MD, DM (Neurology), AIIMS', 'KMC-64109', 'Neurology', 'Stroke & Movement Disorders', 14, '["English","Hindi","Marathi"]', 'Specialist in acute stroke intervention, migraine management, and neuro-rehabilitation.', '["Stroke Thrombolysis","Epilepsy Management","EEG Diagnostics"]', '["AIIMS Gold Medalist"]', 1000, 600, 800, 1],
    [doc3, deptOrtho, 'Dr. Siddharth Patel', 'dr-siddharth-patel', 'Chief Joint Replacement Surgeon', 'MS (Ortho), MCh (UK)', 'KMC-49811', 'Orthopedics', 'Robotic Knee & Hip Replacement', 16, '["English","Hindi","Gujarati"]', 'Internationally trained orthopedic surgeon focused on rapid-recovery robotic arthroplasty.', '["Robotic Knee Replacement","Arthroscopy","Sports Injury Care"]', '["National Ortho Excellence Award"]', 900, 550, 750, 1],
    [doc4, deptPedia, 'Dr. Kavitha Iyer', 'dr-kavitha-iyer', 'Senior Pediatrician', 'MD (Pediatrics), IAP Fellowship', 'KMC-71204', 'Pediatrics', 'Neonatology & Growth Tracking', 12, '["English","Hindi","Kannada","Malayalam"]', 'Dedicated pediatrician known for calm, family-centered care from newborn through adolescence.', '["Vaccinations","Asthma Care","Newborn NICU"]', '["Child Care Champion 2025"]', 700, 450, 600, 0],
  ];
  for (const d of t1Doctors) {
    await db.execute(
      `INSERT INTO doctors (
        id, tenant_id, department_id, full_name, slug, designation, qualifications,
        registration_number, speciality, sub_speciality, experience_years, languages_json,
        biography, expertise_json, awards_json, consultation_fee, follow_up_fee,
        online_consultation_fee, consultation_duration_minutes, is_featured, is_active,
        approval_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 20, ?, 1, 'published', ?, ?)`,
      [d[0], t1Id, d[1], d[2], d[3], d[4], d[5], d[6], d[7], d[8], d[9], d[10], d[11], d[12], d[13], d[14], d[15], d[16], d[17], now, now]
    );
    for (let day = 1; day <= 6; day++) {
      await db.execute(
        `INSERT INTO doctor_schedules (id, tenant_id, doctor_id, day_of_week, start_time, end_time, break_start, break_end, slot_duration_minutes, consultation_type, is_active)
         VALUES (?, ?, ?, ?, '09:00', '17:00', '13:00', '14:00', 20, 'both', 1)`,
        [generateId(), t1Id, d[0], day]
      );
    }
  }

  // Tenant 1 Services & Health Packages
  const t1Services = [
    ['srv-aurelia-echo', deptCardio, '2D Echocardiography & Color Doppler', '2d-echo-doppler', 'Diagnostics', 'High-resolution cardiac ultrasound assessing chamber function and heart valves.', 30, 2800, 2200, 0, 1],
    ['srv-aurelia-mri', deptNeuro, '3 Tesla Brain MRI Scan', '3t-brain-mri', 'Radiology', 'Ultra-fast, low-noise 3T MRI imaging for stroke, headaches and neurological screening.', 45, 7500, 6200, 0, 1],
    ['srv-aurelia-heartpkg', deptCardio, 'Executive Heart Wellness Package', 'executive-heart-package', 'Health Package', 'Includes ECG, TMT, 2D Echo, Lipid Profile, HbA1c, and Senior Cardiologist consult.', 120, 6500, 4999, 1, 1],
    ['srv-aurelia-knee', deptOrtho, 'Robotic Knee Replacement Consultation', 'robotic-knee-consult', 'Surgery', 'Complete biomechanical assessment, X-ray review and surgical planning.', 40, 1500, null, 0, 0],
    ['srv-aurelia-wellbaby', deptPedia, 'Comprehensive Child Wellness Check', 'child-wellness-check', 'Health Package', 'Growth charting, developmental milestone screening, vision check & immunization plan.', 45, 2200, 1799, 1, 0],
  ];
  for (const s of t1Services) {
    await db.execute(
      `INSERT INTO services (
        id, tenant_id, department_id, title, slug, category, description, duration_minutes,
        base_price, discounted_price, price_on_request, show_price_publicly, is_package, is_featured,
        is_active, approval_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?, 1, 'published', ?, ?)`,
      [s[0], t1Id, s[1], s[2], s[3], s[4], s[5], s[6], s[7], s[8], s[9], s[10], now, now]
    );
  }

  // Tenant 1 Certificates
  const soonDate = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  await db.execute(
    `INSERT INTO certificates (id, tenant_id, name, category, issuing_authority, certificate_number, issue_date, expiry_date, verification_url, description, status, approval_status, created_at, updated_at)
     VALUES (?, ?, 'NABH Full Hospital Accreditation', 'NABH', 'National Accreditation Board for Hospitals', 'NABH-H-2024-8821', '2024-03-15', '2028-03-14', 'https://nabh.co', 'Highest tier national accreditation for patient safety and clinical quality standards.', 'valid', 'published', ?, ?)`,
    ['cert-aurelia-nabh', t1Id, now, now]
  );
  await db.execute(
    `INSERT INTO certificates (id, tenant_id, name, category, issuing_authority, certificate_number, issue_date, expiry_date, verification_url, description, status, approval_status, created_at, updated_at)
     VALUES (?, ?, 'NABL Medical Laboratory Accreditation', 'NABL', 'National Accreditation Board for Testing & Calibration Labs', 'MC-4910-NABL', '2024-01-10', ?, 'https://nabl-india.org', 'Certified pathology, microbiology and biochemistry laboratory precision.', 'expiring_soon', 'published', ?, ?)`,
    ['cert-aurelia-nabl', t1Id, soonDate, now, now]
  );
  await db.execute(
    `INSERT INTO certificates (id, tenant_id, name, category, issuing_authority, certificate_number, issue_date, expiry_date, verification_url, description, status, approval_status, created_at, updated_at)
     VALUES (?, ?, 'ISO 9001:2015 Quality Management', 'ISO', 'TÜV SÜD South Asia', 'ISO-9001-2025-119', '2025-06-01', '2028-05-31', 'https://www.tuvsud.com', 'Standardized quality assurance across inpatient, outpatient and diagnostic workflows.', 'valid', 'published', ?, ?)`,
    ['cert-aurelia-iso', t1Id, now, now]
  );

  // Tenant 1 Testimonials, FAQs, Blog
  await db.execute(
    `INSERT INTO testimonials (id, tenant_id, patient_name, department_name, rating, comment, treatment_date, is_verified, is_published, created_at)
     VALUES (?, ?, 'Rameshwar Joshi', 'Cardiology', 5, 'Dr. Arvind Krishnan explained every step of my angioplasty clearly. The nursing team was attentive around the clock and billing was completely transparent.', '2026-11-12', 1, 1, ?)`,
    [generateId(), t1Id, now]
  );
  await db.execute(
    `INSERT INTO testimonials (id, tenant_id, patient_name, department_name, rating, comment, treatment_date, is_verified, is_published, created_at)
     VALUES (?, ?, 'Neha Kulkarni', 'Pediatrics', 5, 'Booking our daughter’s wellness visit online took under two minutes and we barely waited at the clinic. Truly calm and hygienic environment.', '2026-12-03', 1, 1, ?)`,
    [generateId(), t1Id, now]
  );
  await db.execute(
    `INSERT INTO faqs (id, tenant_id, category, question, answer, display_order, is_published, created_at)
     VALUES (?, ?, 'Appointments', 'How do I book an online or in-person consultation?', 'Use the Book Appointment flow to choose your department, doctor, consultation type, date, and preferred time slot. You will receive an instant booking reference.', 1, 1, ?)`,
    [generateId(), t1Id, now]
  );
  await db.execute(
    `INSERT INTO faqs (id, tenant_id, category, question, answer, display_order, is_published, created_at)
     VALUES (?, ?, 'Pricing', 'Are consultation fees and package prices transparent?', 'Yes. All active consultation fees and standard health package rates are published openly and updated only through audited administrative workflows.', 2, 1, ?)`,
    [generateId(), t1Id, now]
  );
  await db.execute(
    `INSERT INTO blog_articles (id, tenant_id, slug, title, excerpt, body, category, author_name, read_time_minutes, is_published, published_at, created_at, updated_at)
     VALUES (?, ?, 'understanding-preventive-heart-screenings', 'When Should You Get a Preventive Heart Screening?', 'Learn the recommended age milestones, risk markers, and simple diagnostic tests that protect your heart long before symptoms appear.', 'Cardiovascular conditions often develop silently over decades. Preventive screening combining ECG, lipid profile, HbA1c and blood pressure monitoring allows specialists to catch elevated risk early. Adults over 35—or over 25 with a family history—should discuss an annual baseline heart check with a cardiologist.', 'Heart Health', 'Dr. Arvind Krishnan', 5, 1, ?, ?, ?)`,
    [generateId(), t1Id, now, now, now]
  );

  // Seed initial meaningful audit events for Aurelia
  await service.audit.record(db, {
    ctx: { requestId: generateId(), tenantId: t1Id, userId: t1Sup1Id, userRole: 'supervisor_1', userName: 'Priya Nair (Supervisor 1)', permissions: DEFAULT_SUPERVISOR_PERMISSIONS },
    actionType: 'update',
    entityType: 'doctor',
    entityId: doc1,
    entityDisplayName: 'Dr. Arvind Krishnan',
    previousValues: { fullName: 'Dr. Arvind Krishnan', consultationFee: 1000, followUpFee: 600 },
    newValues: { fullName: 'Dr. Arvind Krishnan', consultationFee: 1200, followUpFee: 700 },
    changeReason: 'Annual specialist consultation fee revision approved by medical board',
    approvalStatus: 'published',
  });
  await service.audit.record(db, {
    ctx: { requestId: generateId(), tenantId: t1Id, userId: t1Sup2Id, userRole: 'supervisor_2', userName: 'Karthik Subramanian (Supervisor 2)', permissions: DEFAULT_SUPERVISOR_PERMISSIONS },
    actionType: 'update',
    entityType: 'service',
    entityId: 'srv-aurelia-heartpkg',
    entityDisplayName: 'Executive Heart Wellness Package',
    previousValues: { title: 'Executive Heart Wellness Package', discountedPrice: 5499 },
    newValues: { title: 'Executive Heart Wellness Package', discountedPrice: 4999 },
    changeReason: 'Seasonal preventive health awareness discount',
    approvalStatus: 'published',
  });

  // 4. TENANT 2: Veridian Heart & Neuro Institute (Mumbai) - proves full multi-tenant isolation & independent branding!
  const t2Id = 'tenant-veridian-heart';
  await db.execute(
    `INSERT INTO tenants (
      id, slug, name, legal_name, tagline, description, registration_number,
      primary_domain, subdomain, status, plan_id, timezone, currency, approval_mode,
      storage_quota_mb, show_prices_publicly, phone, emergency_phone, email,
      address, city, state, pincode, country, working_hours,
      seo_defaults_json, vision, mission, founded_year, bed_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 'Asia/Kolkata', 'INR', 'approval_required', 2048, 1, ?, ?, ?, ?, ?, ?, ?, 'India', ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      t2Id,
      'veridian-heart',
      'Veridian Heart & Neuro Institute',
      'Veridian Medical Sciences LLP',
      'Super-Specialty Cardiac & Neuro Excellence in Mumbai.',
      'Dedicated 180-bed super-specialty center in Bandra West focusing exclusively on advanced cardiac sciences and neurology.',
      'MH/MUM/HOSP/2020/08812',
      'www.veridianheart.example',
      'veridian-heart',
      planProId,
      '+91 22 6800 4400',
      '+91 22 6800 4999',
      'desk@veridian.hospital',
      'Turner Road, Bandra West',
      'Mumbai',
      'Maharashtra',
      '400050',
      '24×7 Emergency | OPD: Mon–Sat 9:00 AM – 7:00 PM',
      JSON.stringify({
        metaTitle: 'Veridian Heart & Neuro Institute | Mumbai',
        metaDescription: 'Premier cardiac and neuro super-specialty hospital in Bandra West, Mumbai.',
        keywords: ['mumbai heart hospital', 'neuro institute', 'veridian hospital'],
      }),
      'Benchmark super-specialty outcomes with radical transparency.',
      'Combine minimally invasive technology with deeply empathetic patient care.',
      2020,
      180,
      now,
      now,
    ]
  );

  await db.execute(
    `INSERT INTO theme_configs (
      id, tenant_id, preset_name, primary_color, secondary_color, accent_color,
      background_color, surface_color, text_color, font_heading, font_body,
      border_radius, color_mode, animation_intensity, hero_layout, header_style,
      is_draft, version_number, published_at, updated_at
    ) VALUES (?, ?, 'Royal Indigo Trust', '#4338CA', '#6D28D9', '#EC4899', '#F8FAFF', '#FFFFFF', '#0F172A', 'Plus Jakarta Sans', 'Inter', '18px', 'light', 'subtle', 'centered', 'floating', 0, 1, ?, ?)`,
    [generateId(), t2Id, now, now]
  );

  await db.execute(
    `INSERT INTO users (id, tenant_id, email, password_hash, full_name, phone, role, supervisor_slot, permissions_json, status, created_at, updated_at)
     VALUES (?, ?, 'admin@veridian.hospital', ?, 'Dr. Rohan Malhotra', '+91 98200 22001', 'hospital_admin', NULL, ?, 'active', ?, ?)`,
    ['user-veridian-admin', t2Id, adminHash, JSON.stringify(ROLE_DEFAULT_PERMISSIONS.hospital_admin), now, now]
  );
  await db.execute(
    `INSERT INTO users (id, tenant_id, email, password_hash, full_name, phone, role, supervisor_slot, permissions_json, status, created_at, updated_at)
     VALUES (?, ?, 'sup1@veridian.hospital', ?, 'Sneha Kapoor (Supervisor 1)', '+91 98200 22002', 'supervisor_1', 1, ?, 'active', ?, ?)`,
    ['user-veridian-sup1', t2Id, supHash, JSON.stringify(DEFAULT_SUPERVISOR_PERMISSIONS), now, now]
  );
  await db.execute(
    `INSERT INTO users (id, tenant_id, email, password_hash, full_name, phone, role, supervisor_slot, permissions_json, status, created_at, updated_at)
     VALUES (?, ?, 'sup2@veridian.hospital', ?, 'Farhan Shaikh (Supervisor 2)', '+91 98200 22003', 'supervisor_2', 2, ?, 'active', ?, ?)`,
    ['user-veridian-sup2', t2Id, supHash, JSON.stringify(DEFAULT_SUPERVISOR_PERMISSIONS), now, now]
  );

  const vDeptCardio = 'dept-veridian-cardio';
  await db.execute(
    `INSERT INTO departments (id, tenant_id, name, slug, description, icon, head_doctor_name, display_order, is_active, approval_status, created_at, updated_at)
     VALUES (?, ?, 'Cardiac Sciences', 'cardiac-sciences', 'Bypass surgery, TAVR, arrhythmia clinic and heart failure center.', 'HeartPulse', 'Dr. Devika Sen', 1, 1, 'published', ?, ?)`,
    [vDeptCardio, t2Id, now, now]
  );
  await db.execute(
    `INSERT INTO doctors (
      id, tenant_id, department_id, full_name, slug, designation, qualifications,
      registration_number, speciality, sub_speciality, experience_years, languages_json,
      biography, expertise_json, awards_json, consultation_fee, follow_up_fee,
      online_consultation_fee, consultation_duration_minutes, is_featured, is_active,
      approval_status, created_at, updated_at
    ) VALUES (?, ?, ?, 'Dr. Devika Sen', 'dr-devika-sen', 'Director – Cardiac Electrophysiology', 'MD, DM, FHRS', 'MMC-77210', 'Cardiology', 'Arrhythmia & Pacemakers', 17, '["English","Hindi","Bengali"]', 'Leading electrophysiologist specializing in pacemaker implants and ablation therapy.', '["EP Study","Pacemaker","Heart Failure"]', '["Mumbai Top Doctors 2025"]', 1800, 1000, 1400, 20, 1, 1, 'published', ?, ?)`,
    ['doc-veridian-devika', t2Id, vDeptCardio, now, now]
  );
  for (let day = 1; day <= 6; day++) {
    await db.execute(
      `INSERT INTO doctor_schedules (id, tenant_id, doctor_id, day_of_week, start_time, end_time, break_start, break_end, slot_duration_minutes, consultation_type, is_active)
       VALUES (?, ?, 'doc-veridian-devika', ?, '10:00', '16:00', '13:00', '13:30', 20, 'both', 1)`,
      [generateId(), t2Id, day]
    );
  }
  await db.execute(
    `INSERT INTO services (
      id, tenant_id, department_id, title, slug, category, description, duration_minutes,
      base_price, discounted_price, price_on_request, show_price_publicly, is_package, is_featured,
      is_active, approval_status, created_at, updated_at
    ) VALUES (?, ?, ?, 'Holter 48-Hour ECG Monitoring', 'holter-48h-ecg', 'Cardiac Diagnostics', 'Continuous ambulatory rhythm monitoring with cardiologist interpretation.', 30, 4200, 3800, 0, 1, 0, 1, 1, 'published', ?, ?)`,
    ['srv-veridian-holter', t2Id, vDeptCardio, now, now]
  );
}
