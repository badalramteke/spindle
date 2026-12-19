-- ============================================================================
-- Hingna MIDC Spare-Parts Marketplace ("Spindle") — Phase 0 Seed Data
-- Idempotent seed script (ON CONFLICT DO NOTHING) with deterministic UUIDs
-- Covers: 1 admin, 3 verified factories, 3 verified dealers (dealer, workshop,
-- factory_surplus), 1 pending dealer (Rule 1 test), 28 parts, 32 inventory rows
-- ============================================================================

SET search_path = public, extensions;

-- 1. Seed GoTrue auth.users (all required non-null GoTrue columns populated)
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
VALUES
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111101',
    'authenticated',
    'authenticated',
    'admin@spindle-midc.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Spindle Cluster Admin","role":"admin"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111102',
    'authenticated',
    'authenticated',
    'procurement@vidarbhagears.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Rajesh Deshmukh","role":"factory_procurement"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111103',
    'authenticated',
    'authenticated',
    'maintenance@nagpurauto.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Prashant Kulkarni","role":"factory_maintenance"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111104',
    'authenticated',
    'authenticated',
    'stores@deccanagro.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Vikram Joshi","role":"factory_maintenance"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111105',
    'authenticated',
    'authenticated',
    'sales@mahalaxmibearings.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Suresh Agrawal","role":"dealer"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111106',
    'authenticated',
    'authenticated',
    'service@shreeganeshmotors.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Ganesh Thakre","role":"workshop"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111107',
    'authenticated',
    'authenticated',
    'desk@centralindiahydraulics.in',
    extensions.crypt('SpindleDemo@2026', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Nitin Patwardhan","role":"dealer"}'::jsonb,
    now(),
    now()
  )
ON CONFLICT (id) DO NOTHING;

-- 2. Seed auth.identities for email login
INSERT INTO auth.identities (
  id,
  user_id,
  provider_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    '11111111-1111-4111-8111-111111111101',
    '11111111-1111-4111-8111-111111111101',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111101', 'email', 'admin@spindle-midc.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    '11111111-1111-4111-8111-111111111102',
    '11111111-1111-4111-8111-111111111102',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111102', 'email', 'procurement@vidarbhagears.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    '11111111-1111-4111-8111-111111111103',
    '11111111-1111-4111-8111-111111111103',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111103', 'email', 'maintenance@nagpurauto.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    '11111111-1111-4111-8111-111111111104',
    '11111111-1111-4111-8111-111111111104',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111104', 'email', 'stores@deccanagro.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    '11111111-1111-4111-8111-111111111105',
    '11111111-1111-4111-8111-111111111105',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111105', 'email', 'sales@mahalaxmibearings.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  ),
  (
    '11111111-1111-4111-8111-111111111106',
    '11111111-1111-4111-8111-111111111106',
    '11111111-1111-4111-8111-111111111106',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111106', 'email', 'service@shreeganeshmotors.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  ),
  (
    '11111111-1111-4111-8111-111111111107',
    '11111111-1111-4111-8111-111111111107',
    '11111111-1111-4111-8111-111111111107',
    jsonb_build_object('sub', '11111111-1111-4111-8111-111111111107', 'email', 'desk@centralindiahydraulics.in', 'email_verified', true, 'phone_verified', false),
    'email',
    now(),
    now(),
    now()
  )
ON CONFLICT DO NOTHING;

-- 3. Seed public.users
INSERT INTO public.users (id, email, full_name, phone, role, is_verified)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'admin@spindle-midc.in', 'Spindle Cluster Admin', '+91-98230-10001', 'admin', true),
  ('11111111-1111-4111-8111-111111111102', 'procurement@vidarbhagears.in', 'Rajesh Deshmukh', '+91-98230-20001', 'factory_procurement', true),
  ('11111111-1111-4111-8111-111111111103', 'maintenance@nagpurauto.in', 'Prashant Kulkarni', '+91-98230-20002', 'factory_maintenance', true),
  ('11111111-1111-4111-8111-111111111104', 'stores@deccanagro.in', 'Vikram Joshi', '+91-98230-20003', 'factory_maintenance', true),
  ('11111111-1111-4111-8111-111111111105', 'sales@mahalaxmibearings.in', 'Suresh Agrawal', '+91-98230-30001', 'dealer', true),
  ('11111111-1111-4111-8111-111111111106', 'service@shreeganeshmotors.in', 'Ganesh Thakre', '+91-98230-30002', 'workshop', true),
  ('11111111-1111-4111-8111-111111111107', 'desk@centralindiahydraulics.in', 'Nitin Patwardhan', '+91-98230-30003', 'dealer', false)
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  full_name = EXCLUDED.full_name,
  phone = EXCLUDED.phone,
  role = EXCLUDED.role,
  is_verified = EXCLUDED.is_verified;

-- 4. Seed 3 Verified Hingna MIDC Factories
INSERT INTO public.factories (
  id, owner_user_id, name, address, latitude, longitude, contact_person, phone, verification_status, zone, gst_number
)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111102',
    'Vidarbha Precision Gears',
    'Plot E-14, MIDC Hingna Phase I, Nagpur 440016',
    21.1128,
    78.9964,
    'Rajesh Deshmukh',
    '+91-98230-20001',
    'verified',
    'hingna_phase_1',
    '27AAACV4129K1Z4'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111103',
    'Nagpur Auto Ancillaries Pvt Ltd',
    'Plot J-42, MIDC Hingna Phase II, Nagpur 440016',
    21.1035,
    78.9832,
    'Prashant Kulkarni',
    '+91-98230-20002',
    'verified',
    'hingna_phase_2',
    '27AABCN8841M1Z9'
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111104',
    'Deccan Agro Implements',
    'Plot C-08, Hingna Road Industrial Belt, Nagpur 440016',
    21.1214,
    79.0156,
    'Vikram Joshi',
    '+91-98230-20003',
    'verified',
    'hingna_road',
    '27AAACD6512P1Z2'
  )
ON CONFLICT (id) DO NOTHING;

-- 5. Seed 3 Verified Dealers (dealer, workshop, factory_surplus) + 1 Pending Dealer (Rule 1 test)
INSERT INTO public.dealers (
  id, owner_user_id, business_name, address, latitude, longitude, gst_number, verification_status, rating, supplier_type, zone, phone, rating_count
)
VALUES
  (
    '33333333-3333-4333-8333-333333333301',
    '11111111-1111-4111-8111-111111111105',
    'Mahalaxmi Bearing & Mill Store',
    'Shop 4, Hingna T-Point Market, Hingna Road, Nagpur 440016',
    21.1214,
    79.0156,
    '27AFAPM3321L1Z8',
    'verified',
    4.80,
    'dealer',
    'hingna_road',
    '+91-98230-30001',
    24
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    '11111111-1111-4111-8111-111111111106',
    'Shree Ganesh Motor Rewinding & Spares',
    'Plot B-19, MIDC Hingna Phase I, Nagpur 440016',
    21.1135,
    78.9972,
    '27BGPGT7742Q1Z1',
    'verified',
    4.65,
    'workshop',
    'hingna_phase_1',
    '+91-98230-30002',
    18
  ),
  (
    '33333333-3333-4333-8333-333333333303',
    '11111111-1111-4111-8111-111111111102',
    'Vidarbha Precision Surplus Store',
    'Plot E-14 (Storeroom B), MIDC Hingna Phase I, Nagpur 440016',
    21.1128,
    78.9964,
    '27AAACV4129K1Z4',
    'verified',
    4.90,
    'factory_surplus',
    'hingna_phase_1',
    '+91-98230-20001',
    7
  ),
  (
    '33333333-3333-4333-8333-333333333304',
    '11111111-1111-4111-8111-111111111107',
    'Central India Hydraulics & Pneumatics',
    'Gala 11, Lokmanya Nagar Industrial Estate, Nagpur 440016',
    21.1162,
    79.0241,
    '27AAHCC9021R1Z6',
    'pending',
    0.00,
    'dealer',
    'lokmanya_nagar',
    '+91-98230-30003',
    0
  )
ON CONFLICT (id) DO NOTHING;

-- 6. Seed 28 Realistic Hingna MIDC Spare Parts
INSERT INTO public.parts (
  id, part_number, name, brand, category, description, compatible_machine, compatible_codes, weight_kg
)
VALUES
  (
    '44444444-4444-4444-8444-444444444401',
    '6205-2RS',
    'SKF 6205-2RS Deep Groove Ball Bearing',
    'SKF',
    'Bearings',
    '25mm bore, 52mm OD, 15mm width, double rubber sealed high-speed ball bearing',
    'CNC Lathe, Conveyor Roller, Induction Motor',
    'FAG 6205-2RSR, NBC 6205-2RS, NTN 6205LLU',
    0.13
  ),
  (
    '44444444-4444-4444-8444-444444444402',
    'E2B-M12KS04-WP-B1',
    'Omron E2B-M12KS04-WP-B1 Proximity Sensor',
    'Omron',
    'Sensors',
    'M12 shielded inductive proximity sensor, 4mm sensing, 24V DC PNP NO, 2m cable',
    'CNC Indexing Turret, Packaging Line, Press Feeder',
    'Autonics PR12-4DP, Pepperl+Fuchs NBB4-12GM50-E2',
    0.08
  ),
  (
    '44444444-4444-4444-8444-444444444403',
    'B52',
    'Fenner B52 Classic V-Belt',
    'Fenner',
    'Belts',
    'B-section classic wrapped V-belt, 17x11mm profile, 52 inch inside length',
    'Air Compressor, Pillar Drill, Line Conveyor Drive',
    'Pix B52, Dunlop B52, Gates B52 Hi-Power',
    0.25
  ),
  (
    '44444444-4444-4444-8444-444444444404',
    'DSG-01-3C2',
    'Yuken DSG-01-3C2 Solenoid Directional Valve',
    'Yuken',
    'Valves',
    'NG6 CETOP 3 hydraulic directional control valve, 24V DC double solenoid, 3-position',
    'Hydraulic Power Pack, Injection Moulding Press',
    'Rexroth 4WE6J6X, Polyhydron 4WSE6, Vickers DG4V-3',
    1.80
  ),
  (
    '44444444-4444-4444-8444-444444444405',
    'CG-5HP-1440-3P',
    'Crompton 5HP 3-Phase Induction Motor',
    'Crompton Greaves',
    'Motors',
    '5HP (3.7 kW), 1440 RPM, 415V 50Hz, TEFC foot-mounted B3 frame 112M motor',
    'Hydraulic Pump Unit, Lathe Main Drive, Blower',
    'ABB M2BAX 112M 4P, Siemens 1LE7 3.7kW, Kirloskar 5HP',
    38.00
  ),
  (
    '44444444-4444-4444-8444-444444444406',
    '6204-2RS',
    'SKF 6204-2RS Deep Groove Ball Bearing',
    'SKF',
    'Bearings',
    '20mm bore, 47mm OD, 14mm width, double lip sealed bearing',
    'Coolant Pump, Small Gear Reducer, Blower Shaft',
    'FAG 6204-2RSR, NBC 6204-2RS, NSK 6204DDU',
    0.11
  ),
  (
    '44444444-4444-4444-8444-444444444407',
    '6306-2Z',
    'FAG 6306-2Z Shielded Ball Bearing',
    'FAG',
    'Bearings',
    '30mm bore, 72mm OD, 19mm width, double metal shield heavy-duty bearing',
    '5HP Electric Motor DE Side, Worm Gearbox',
    'SKF 6306-2Z, NBC 6306ZZ, NTN 6306ZZ',
    0.35
  ),
  (
    '44444444-4444-4444-8444-444444444408',
    'UCP205',
    'NTN UCP205 Pillow Block Bearing Unit',
    'NTN',
    'Bearings',
    '25mm shaft diameter cast iron pillow block plummer bearing with grease nipple',
    'Belt Conveyor, Agro Thresher Shaft, Exhaust Fan',
    'SKF SY 25 TF, FYH UCP205, NBC UCP205',
    0.82
  ),
  (
    '44444444-4444-4444-8444-444444444409',
    '30206-J2',
    'NBC 30206 Tapered Roller Bearing',
    'NBC',
    'Bearings',
    '30mm bore, 62mm OD, 17.25mm width, single-row tapered roller bearing',
    'Gearbox Output Shaft, Milling Spindle, Axle Hub',
    'SKF 30206 J2/Q, FAG 30206-A, Timken 30206M',
    0.24
  ),
  (
    '44444444-4444-4444-8444-444444444410',
    'A48',
    'Pix A48 Industrial V-Belt',
    'Pix',
    'Belts',
    'A-section wrapped V-belt, 13x8mm profile, 48 inch inside length, oil & heat resistant',
    'Bench Grinder, Coolant Blower, Light Lathes',
    'Fenner A48, Gates A48, Dunlop A48',
    0.16
  ),
  (
    '44444444-4444-4444-8444-444444444411',
    'SPB1600',
    'Gates SPB1600 Narrow Wedge V-Belt',
    'Gates',
    'Belts',
    'SPB wedge profile 16.3x13mm, 1600mm pitch length for high-torque pulley drives',
    'Power Press Flywheel, Crusher Drive, Heavy Compressor',
    'Fenner SPB1600, Optibelt SPB1600, Pix SPB1600',
    0.42
  ),
  (
    '44444444-4444-4444-8444-444444444412',
    'HTD-800-8M-30',
    'Optibelt HTD 800-8M-30 Timing Belt',
    'Optibelt',
    'Belts',
    '800mm pitch length, 8mm pitch, 100 teeth, 30mm width neoprene synchronous timing belt',
    'CNC Spindle Drive, Servo Axis, Rotary Indexer',
    'Gates 800-8M-30, Fenner 800-8M-30, Megadyne 800-8M-30',
    0.28
  ),
  (
    '44444444-4444-4444-8444-444444444413',
    'E3Z-D61',
    'Omron E3Z-D61 Photoelectric Sensor',
    'Omron',
    'Sensors',
    'Diffuse-reflective compact photoelectric sensor, 100mm range, 12-24V DC NPN',
    'Carton Conveyor, Bottle Counter, Chute Jam Detector',
    'Autonics BJ100-DDT, Sick WT4-2N132',
    0.07
  ),
  (
    '44444444-4444-4444-8444-444444444414',
    'XS1M18PA370',
    'Telemecanique XS1M18PA370 M18 Sensor',
    'Schneider',
    'Sensors',
    'M18 cylindrical flush inductive sensor, 5mm range, 12-24V DC PNP',
    'Hydraulic Press Stroke Limit, Automated Welding Jig',
    'Omron E2E-X5ME1, IFM IG5554',
    0.12
  ),
  (
    '44444444-4444-4444-8444-444444444415',
    '4V210-08',
    'Janatics 4V210-08 Pneumatic Solenoid Valve',
    'Janatics',
    'Valves',
    '5/2-way single solenoid pneumatic valve, 1/4 inch BSP port, 24V DC coil',
    'Pneumatic Clamping Cylinder, Air Ejector, Spot Welder',
    'Festo MFH-5-1/4, Airtac 4V210-08, SMC SY5120',
    0.32
  ),
  (
    '44444444-4444-4444-8444-444444444416',
    'BV-25-SS316',
    'L&T 1-Inch SS316 2-Piece Ball Valve',
    'L&T Valves',
    'Valves',
    '25mm (1 inch) screwed BSP full-bore SS316 industrial ball valve with PTFE seat',
    'Coolant Manifold, Chemical Dosing Line, Process Piping',
    'Audco 1" Ball Valve, Leader 25mm SS Ball Valve',
    0.95
  ),
  (
    '44444444-4444-4444-8444-444444444417',
    'NRV-12-HYD',
    'Polyhydron 1/2" Inline Hydraulic Check Valve',
    'Polyhydron',
    'Valves',
    '1/2 inch BSP inline non-return valve, 315 bar max pressure, 0.5 bar cracking',
    'Hydraulic Power Pack Return Line, Press Manifold',
    'Yuken CIT-04, Rexroth S15A1',
    0.55
  ),
  (
    '44444444-4444-4444-8444-444444444418',
    'TC-35-55-10',
    'SKF CR 35x55x10 Double Lip Oil Seal',
    'SKF',
    'Hydraulics',
    '35mm shaft, 55mm OD, 10mm width NBR nitrile rotary shaft oil seal with garter spring',
    'Hydraulic Pump Shaft, Worm Gearbox Input Seal',
    'NOK TC 35-55-10, Corteco 35x55x10, Fenner OS355510',
    0.05
  ),
  (
    '44444444-4444-4444-8444-444444444419',
    'R2AT-08-1500',
    'Parker R2AT 1/2" Hydraulic Hose Assembly',
    'Parker',
    'Hydraulics',
    '1/2 inch double-wire braided SAE 100R2AT hydraulic hose, 1.5m length, 1/2 BSP female swivel ends',
    'Baling Press Cylinder, Excavator Boom, Mould Clamp',
    'Gates M2T 1/2", Polyhose R2AT-08 1500mm',
    1.45
  ),
  (
    '44444444-4444-4444-8444-444444444420',
    'UN-40-50-6',
    'Hallite UN 40x50x6 Hydraulic U-Cup Seal',
    'Hallite',
    'Hydraulics',
    '40mm ID, 50mm OD, 6mm height polyurethane hydraulic piston/rod U-cup seal',
    'Hydraulic Press Cylinder, Lift Table Ram',
    'NOK UN 40x50x6, Trelleborg U-Cup 40x50',
    0.04
  ),
  (
    '44444444-4444-4444-8444-444444444421',
    'ABB-2HP-1440',
    'ABB 2HP 3-Phase Foot-Mounted Motor',
    'ABB',
    'Motors',
    '2HP (1.5 kW), 1440 RPM, 415V IE2 efficiency 90L frame induction motor',
    'Conveyor Gearmotor, Coolant Recirculation Pump',
    'Crompton 2HP 4P, Siemens 1LE7 1.5kW',
    19.50
  ),
  (
    '44444444-4444-4444-8444-444444444422',
    'VFD-EL-2P2KW',
    'Delta VFD-EL 3HP Variable Frequency Drive',
    'Delta',
    'Motors',
    '2.2 kW (3HP) 415V 3-phase AC micro drive with built-in keypad and RS-485 Modbus',
    'Conveyor Speed Control, Lathe Spindle Inverter, Mixer',
    'Schneider ATV310HU22N4E, Yaskawa V1000 2.2kW',
    2.10
  ),
  (
    '44444444-4444-4444-8444-444444444423',
    'M12X50-SS304-25',
    'Unbrako M12x50 SS304 Hex Bolt & Nut Pack (25 pcs)',
    'Unbrako',
    'Fasteners',
    '25 pieces M12 x 50mm A2-70 stainless steel hex head bolts with matching nyloc nuts',
    'Motor Baseplate Mounting, Flange Joint, Machine Guard',
    'TVS M12x50 SS304, APL M12x50 Hex Set',
    1.65
  ),
  (
    '44444444-4444-4444-8444-444444444424',
    'M10X35-12.9-20',
    'Unbrako M10x35 Allen Socket Cap Screw Pack (20 pcs)',
    'Unbrako',
    'Fasteners',
    '20 pieces M10 x 35mm DIN 912 grade 12.9 high-tensile black alloy socket head cap screws',
    'Die Clamp, CNC Toolpost, Coupling Hub',
    'TVS M10x35 12.9 SHCS, Sundram Fasteners M10x35',
    0.70
  ),
  (
    '44444444-4444-4444-8444-444444444425',
    'LC1D18M7',
    'Schneider LC1D18M7 TeSys D Power Contactor',
    'Schneider',
    'Electricals',
    '18A AC-3 3-pole power contactor, 220V AC coil, 1NO+1NC auxiliary contacts',
    'DOL Motor Starter, Heater Panel, Compressor Starter',
    'L&T MNX-18 220V, Siemens 3RT2025-1AN20',
    0.34
  ),
  (
    '44444444-4444-4444-8444-444444444426',
    'MNX-R-12',
    'L&T MNX Thermal Overload Relay (9-15A)',
    'L&T Switchgear',
    'Electricals',
    '9 to 15A adjustable bimetallic thermal overload relay with phase-failure protection',
    '5HP Motor Starter Panel, Pump Control Box',
    'Schneider LRD16, Siemens 3RU2126-4AB0',
    0.19
  ),
  (
    '44444444-4444-4444-8444-444444444427',
    '5SL63327RC',
    'Siemens 32A 3-Pole C-Curve MCB',
    'Siemens',
    'Electricals',
    '32 Amp 3-pole 415V AC C-curve miniature circuit breaker, 7.5kA breaking capacity',
    'Machine Main Isolator, CNC Feeder Panel',
    'Schneider A9N18367, Havells DHMGCTPF032',
    0.36
  ),
  (
    '44444444-4444-4444-8444-444444444428',
    'PUN-8X1.25-BL',
    'Festo PUN-8x1.25 Pneumatic PU Tube (25m Roll)',
    'Festo',
    'Other',
    '8mm OD x 5.7mm ID blue polyurethane flexible pneumatic air tubing, 25 meter coil',
    'Pneumatic Actuator Line, Air Blow Gun, CNC Chuck Air',
    'Janatics PU08055, SMC TU0805B-20',
    0.85
  )
ON CONFLICT (id) DO NOTHING;

-- 7. Seed 32 Inventory Rows
-- 28 rows owned by the 3 verified dealers (visible publicly per Rule 1)
-- 4 rows owned by pending dealer 33333333-...04 (hidden publicly per Rule 1)
INSERT INTO public.inventory (
  id, dealer_id, part_id, quantity, minimum_quantity, condition, price, stock_status, last_verified_at, reserved_quantity
)
VALUES
  -- Mahalaxmi Bearing & Mill Store (dealer, verified)
  ('55555555-5555-4555-8555-555555555501', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444401', 24, 4, 'new_oem', 340.00, 'in_stock', now() - interval '2 hours', 0),
  ('55555555-5555-4555-8555-555555555502', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444402', 8, 2, 'new_oem', 1450.00, 'in_stock', now() - interval '4 hours', 0),
  ('55555555-5555-4555-8555-555555555503', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444403', 14, 3, 'new_oem', 420.00, 'in_stock', now() - interval '6 hours', 0),
  ('55555555-5555-4555-8555-555555555504', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444406', 18, 4, 'new_oem', 290.00, 'in_stock', now() - interval '1 day', 0),
  ('55555555-5555-4555-8555-555555555505', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444407', 10, 2, 'new_oem', 680.00, 'in_stock', now() - interval '12 hours', 0),
  ('55555555-5555-4555-8555-555555555506', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444408', 9, 2, 'new_oem', 840.00, 'in_stock', now() - interval '18 hours', 0),
  ('55555555-5555-4555-8555-555555555507', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444409', 12, 3, 'new_aftermarket', 510.00, 'in_stock', now() - interval '5 days', 0),
  ('55555555-5555-4555-8555-555555555508', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444410', 20, 4, 'new_oem', 210.00, 'in_stock', now() - interval '8 hours', 0),
  ('55555555-5555-4555-8555-555555555509', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444411', 6, 2, 'new_oem', 960.00, 'in_stock', now() - interval '3 days', 0),
  ('55555555-5555-4555-8555-555555555510', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444412', 3, 2, 'new_oem', 1180.00, 'in_stock', now() - interval '20 hours', 0),
  ('55555555-5555-4555-8555-555555555511', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444418', 16, 4, 'new_oem', 260.00, 'in_stock', now() - interval '10 hours', 0),
  ('55555555-5555-4555-8555-555555555512', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444423', 15, 3, 'new_oem', 640.00, 'in_stock', now() - interval '2 days', 0),
  ('55555555-5555-4555-8555-555555555513', '33333333-3333-4333-8333-333333333301', '44444444-4444-4444-8444-444444444424', 2, 2, 'new_oem', 490.00, 'low_stock', now() - interval '19 days', 0),

  -- Shree Ganesh Motor Rewinding & Spares (workshop, verified)
  ('55555555-5555-4555-8555-555555555514', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444405', 2, 1, 'refurbished', 12500.00, 'in_stock', now() - interval '3 hours', 0),
  ('55555555-5555-4555-8555-555555555515', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444401', 10, 2, 'new_aftermarket', 295.00, 'in_stock', now() - interval '5 hours', 0),
  ('55555555-5555-4555-8555-555555555516', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444404', 2, 1, 'refurbished', 4800.00, 'in_stock', now() - interval '7 hours', 0),
  ('55555555-5555-4555-8555-555555555517', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444413', 4, 1, 'new_oem', 1850.00, 'in_stock', now() - interval '1 day', 0),
  ('55555555-5555-4555-8555-555555555518', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444421', 3, 1, 'refurbished', 6900.00, 'in_stock', now() - interval '9 hours', 0),
  ('55555555-5555-4555-8555-555555555519', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444422', 2, 1, 'new_oem', 8950.00, 'in_stock', now() - interval '14 hours', 0),
  ('55555555-5555-4555-8555-555555555520', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444425', 11, 2, 'new_oem', 1320.00, 'in_stock', now() - interval '4 hours', 0),
  ('55555555-5555-4555-8555-555555555521', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444426', 7, 2, 'new_oem', 1150.00, 'in_stock', now() - interval '6 days', 0),
  ('55555555-5555-4555-8555-555555555522', '33333333-3333-4333-8333-333333333302', '44444444-4444-4444-8444-444444444427', 9, 2, 'new_oem', 980.00, 'in_stock', now() - interval '16 hours', 0),

  -- Vidarbha Precision Surplus Store (factory_surplus, verified)
  ('55555555-5555-4555-8555-555555555523', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444402', 5, 1, 'surplus_unused', 1290.00, 'in_stock', now() - interval '3 hours', 0),
  ('55555555-5555-4555-8555-555555555524', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444414', 4, 1, 'surplus_unused', 1620.00, 'in_stock', now() - interval '1 day', 0),
  ('55555555-5555-4555-8555-555555555525', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444415', 6, 1, 'surplus_unused', 890.00, 'in_stock', now() - interval '11 hours', 0),
  ('55555555-5555-4555-8555-555555555526', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444416', 3, 1, 'surplus_unused', 1480.00, 'in_stock', now() - interval '4 days', 0),
  ('55555555-5555-4555-8555-555555555527', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444417', 4, 1, 'surplus_unused', 1120.00, 'in_stock', now() - interval '17 days', 0),
  ('55555555-5555-4555-8555-555555555528', '33333333-3333-4333-8333-333333333303', '44444444-4444-4444-8444-444444444428', 5, 1, 'surplus_unused', 1350.00, 'in_stock', now() - interval '8 hours', 0),

  -- Central India Hydraulics & Pneumatics (dealer, PENDING — must be excluded by RLS Rule 1)
  ('55555555-5555-4555-8555-555555555529', '33333333-3333-4333-8333-333333333304', '44444444-4444-4444-8444-444444444404', 4, 1, 'new_oem', 4650.00, 'in_stock', now() - interval '1 hour', 0),
  ('55555555-5555-4555-8555-555555555530', '33333333-3333-4333-8333-333333333304', '44444444-4444-4444-8444-444444444415', 12, 2, 'new_oem', 860.00, 'in_stock', now() - interval '1 hour', 0),
  ('55555555-5555-4555-8555-555555555531', '33333333-3333-4333-8333-333333333304', '44444444-4444-4444-8444-444444444419', 7, 2, 'new_oem', 1240.00, 'in_stock', now() - interval '2 hours', 0),
  ('55555555-5555-4555-8555-555555555532', '33333333-3333-4333-8333-333333333304', '44444444-4444-4444-8444-444444444420', 25, 5, 'new_oem', 195.00, 'in_stock', now() - interval '2 hours', 0)
ON CONFLICT (id) DO NOTHING;
