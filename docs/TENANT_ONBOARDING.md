# Tenant Onboarding Guide

1. Sign in as **Platform Super Admin** at `/admin`.
2. Navigate to **Platform SaaS Admin → Register New Hospital Tenant**.
3. Enter the hospital's name, unique URL slug, city, and subscription plan.
4. Assign a Hospital Administrator account via API or onboarding wizard.
5. Configure **Supervisor 1** (`slot: 1`) and **Supervisor 2** (`slot: 2`) inside **Supervisors (2 Max)**. A third supervisor cannot be created.
6. Set the hospital's **Approval Mode** (`direct`, `approval_required`, or `hybrid`).
7. Configure branding & colors under **Theme Engine** and publish live.
8. Add Departments, Doctors, Services/Pricing, and Accreditations/Certificates.
9. Verify the live site at `/h/<slug>` and test booking at `/h/<slug>/book`.
