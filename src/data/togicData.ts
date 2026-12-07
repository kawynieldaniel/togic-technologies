export type ServiceCategory =
  | 'all'
  | 'it-cyber'
  | 'security-fencing'
  | 'power-solar'
  | 'auto-ac-fire';

export interface ServiceItem {
  id: string;
  number: string;
  title: string;
  category: Exclude<ServiceCategory, 'all'>;
  categoryLabel: string;
  summary: string;
  deliverables: string[];
  turnaround: string;
  imageUrl: string;
  imageAlt: string;
  featured?: boolean;
}

export interface ContactLine {
  id: string;
  label: string;
  raw: string;
  formatted: string;
  role: string;
}

export interface EngineeringStandard {
  number: string;
  title: string;
  description: string;
  metric: string;
}

export const COMPANY_INFO = {
  name: 'TOGIC TECHNOLOGIES',
  motto: "WE DON'T FINISH UNTIL WE FINISH",
  logoPath: '/assets/aistudio/logo_6f229ba2.png',
  regionLabel: 'Uganda Engineering, IT, Security & Supply Operations',
  tagline:
    'Integrated engineering, IT hardware & software repair, perimeter security, solar power, automotive batteries, fire safety, AC installation, and direct site deliveries.',
};

export const CONTACT_LINES: ContactLine[] = [
  {
    id: 'primary-dispatch',
    label: 'Line 01',
    raw: '+256704430743',
    formatted: '+256 704 430 743',
    role: 'Primary Dispatch & Installations',
  },
  {
    id: 'technical-desk',
    label: 'Line 02',
    raw: '+256786868358',
    formatted: '+256 786 868 358',
    role: 'IT Repair, Cyber & Software Desk',
  },
  {
    id: 'sales-deliveries',
    label: 'Line 03',
    raw: '+256702150635',
    formatted: '+256 702 150 635',
    role: 'Solar, Batteries & Deliveries',
  },
];

export const CATEGORY_TABS: { id: ServiceCategory; label: string }[] = [
  { id: 'all', label: 'All Services' },
  { id: 'it-cyber', label: 'IT & Cyber' },
  { id: 'security-fencing', label: 'Security & Fencing' },
  { id: 'power-solar', label: 'Power & Solar' },
  { id: 'auto-ac-fire', label: 'Auto, AC & Fire' },
];

export const SERVICES: ServiceItem[] = [
  {
    id: 'phone-computer-repair',
    number: '01',
    title: 'Phone & Computer Repair',
    category: 'it-cyber',
    categoryLabel: 'IT & Cyber',
    summary:
      'Board-level hardware diagnostics, screen and battery replacements, charging port soldering, laptop hinge restoration, and SSD/RAM upgrades for smartphones, desktops, and laptops.',
    deliverables: [
      'Component-level fault diagnosis',
      'OEM-grade screen & battery swaps',
      'Thermal servicing & storage upgrades',
    ],
    turnaround: 'Same-day bench diagnostics',
    imageUrl: '/src/assets/images/service_phone_computer_repair_togic_sm_1796644136527.jpg',
    imageAlt: 'Black TOGIC TECHNOLOGIES technician performing board-level phone and laptop repair in branded apron',
    featured: true,
  },
  {
    id: 'software-works-repairs',
    number: '02',
    title: 'Software Works & Repairs',
    category: 'it-cyber',
    categoryLabel: 'IT & Cyber',
    summary:
      'Operating system recovery, firmware flashing, malware removal, business workstation provisioning, data backup recovery, and licensed software configuration.',
    deliverables: [
      'OS repair & driver configuration',
      'Virus cleanup & data recovery',
      'Business & office suite setup',
    ],
    turnaround: 'Bench or on-site remote support',
    imageUrl: '/src/assets/images/service_phone_computer_repair_togic_sm_1796644136527.jpg',
    imageAlt: 'Black TOGIC TECHNOLOGIES technician diagnosing laptop and smartphone hardware and software faults',
  },
  {
    id: 'cyber-security-installations',
    number: '03',
    title: 'Cyber Security Installations & Maintenance',
    category: 'it-cyber',
    categoryLabel: 'IT & Cyber',
    summary:
      'End-to-end CCTV IP surveillance, network firewall hardening, biometric access control, NVR storage configuration, and scheduled preventive maintenance contracts.',
    deliverables: [
      'HD IP & night-vision CCTV systems',
      'Router, firewall & LAN hardening',
      'Scheduled system health audits',
    ],
    turnaround: '24/7 monitoring-ready setup',
    imageUrl: '/src/assets/images/service_cyber_cctv_togic_sm_1796644137218.jpg',
    imageAlt: 'Black TOGIC TECHNOLOGIES cyber security engineer in branded uniform configuring a network rack and CCTV monitor',
    featured: true,
  },
  {
    id: 'electrical-installations',
    number: '04',
    title: 'Electrical Installations & Works',
    category: 'power-solar',
    categoryLabel: 'Power & Solar',
    summary:
      'Full domestic and commercial wiring, distribution board assembly, earthing and surge protection, changeover switches, and fault troubleshooting built to code.',
    deliverables: [
      'Single & three-phase DB wiring',
      'Earthing & surge arrestor protection',
      'Load balancing & fault tracing',
    ],
    turnaround: 'Site survey within 24 hours',
    imageUrl: '/src/assets/images/service_solar_electrical_togic_sm_1796644137194.jpg',
    imageAlt: 'Black TOGIC TECHNOLOGIES electrical engineer in branded uniform testing a hybrid inverter and breaker panel',
    featured: true,
  },
  {
    id: 'solar-systems',
    number: '05',
    title: 'Solar Systems',
    category: 'power-solar',
    categoryLabel: 'Power & Solar',
    summary:
      'Custom hybrid and off-grid solar arrays with MPPT charge controllers, pure sine-wave inverters, and deep-cycle lithium or gel battery banks sized to your exact daily load.',
    deliverables: [
      'Load audit & solar array sizing',
      'Inverter & lithium bank integration',
      'Roof or ground-mount racking',
    ],
    turnaround: 'Full commissioning & load test',
    imageUrl: '/src/assets/images/service_solar_electrical_togic_sm_1796644137194.jpg',
    imageAlt: 'Black TOGIC TECHNOLOGIES solar technician in branded uniform inspecting a hybrid inverter and lithium battery bank',
    featured: true,
  },
  {
    id: 'electric-fencing',
    number: '06',
    title: 'Electric Fencing',
    category: 'security-fencing',
    categoryLabel: 'Security & Fencing',
    summary:
      'High-voltage perimeter energizer systems with multi-zone tamper sensing, lightning diverters, warning signage, and battery backup for continuous perimeter defense.',
    deliverables: [
      'Multi-strand high-tensile wiring',
      'Dual-zone energizer & alarm trigger',
      'Backup battery for grid outages',
    ],
    turnaround: 'Perimeter survey & tension test',
    imageUrl: '/src/assets/images/service_perimeter_security_1796642821153.jpg',
    imageAlt: 'Multi-strand high-voltage electric fencing mounted along a modern perimeter wall',
  },
  {
    id: 'razor-wire',
    number: '07',
    title: 'Razor-Wire Fencing',
    category: 'security-fencing',
    categoryLabel: 'Security & Fencing',
    summary:
      'Heavy-gauge galvanized concertina and flat-wrap razor-wire installations anchored on reinforced Y-arms and wall brackets to deter forced boundary entry.',
    deliverables: [
      'Hot-dip galvanized concertina coils',
      'Welded heavy-duty wall brackets',
      'Standalone or electric-fence combo',
    ],
    turnaround: 'Rapid perimeter deployment',
    imageUrl: '/src/assets/images/service_perimeter_security_1796642821153.jpg',
    imageAlt: 'Galvanized concertina razor-wire coils installed on top of a concrete boundary wall',
  },
  {
    id: 'automatic-gates',
    number: '08',
    title: 'Automatic Gates',
    category: 'security-fencing',
    categoryLabel: 'Security & Fencing',
    summary:
      'Motorized sliding and swing gate automation equipped with infrared safety beams, encrypted remotes, GSM phone-call openers, and battery backup.',
    deliverables: [
      'Heavy-duty sliding & swing motors',
      'Anti-crush safety photocell beams',
      'Remote, keypad & GSM control',
    ],
    turnaround: 'Precision track alignment',
    imageUrl: '/src/assets/images/service_perimeter_security_1796642821153.jpg',
    imageAlt: 'Motorized automatic sliding security gate with safety sensors and electric fence',
  },
  {
    id: 'burglar-alarm-system',
    number: '09',
    title: 'Burglar Alarm Systems',
    category: 'security-fencing',
    categoryLabel: 'Security & Fencing',
    summary:
      'Wired and wireless intrusion panels combining PIR motion detectors, magnetic door/window contacts, glass-break sensors, high-decibel sirens, and GSM alerts.',
    deliverables: [
      'Zoned PIR & door contact sensors',
      'GSM SMS & call alert module',
      'Panic buttons & backup power',
    ],
    turnaround: 'Clean concealed cabling',
    imageUrl: '/src/assets/images/service_cyber_cctv_togic_sm_1796644137218.jpg',
    imageAlt: 'Black TOGIC TECHNOLOGIES security specialist in branded uniform verifying CCTV surveillance and intrusion alert systems',
  },
  {
    id: 'fire-alarm-system',
    number: '10',
    title: 'Fire Alarm Systems',
    category: 'auto-ac-fire',
    categoryLabel: 'Auto, AC & Fire',
    summary:
      'Addressable and conventional fire detection panels with optical smoke detectors, heat sensors, manual break-glass call points, and emergency strobe sounders.',
    deliverables: [
      'Smoke & thermal detector grids',
      'Manual call points & strobe sirens',
      'Zone testing & commissioning logs',
    ],
    turnaround: 'Compliance-tested handover',
    imageUrl: '/src/assets/images/service_fire_safety_ac_1796642821044.jpg',
    imageAlt: 'Ceiling optical smoke detector fire alarm and building emergency safety setup',
  },
  {
    id: 'fire-extinguishers',
    number: '11',
    title: 'Fire Extinguishers',
    category: 'auto-ac-fire',
    categoryLabel: 'Auto, AC & Fire',
    summary:
      'Supply, wall-bracket mounting, pressure inspection, and refilling of ABC dry powder, CO2, foam, and water extinguishers for offices, homes, and vehicles.',
    deliverables: [
      'ABC powder, CO2 & foam units',
      'Wall bracket & signage mounting',
      'Scheduled pressure & refill checks',
    ],
    turnaround: 'Direct delivery & mounting',
    imageUrl: '/src/assets/images/service_fire_safety_ac_1796642821044.jpg',
    imageAlt: 'Wall-mounted red ABC dry powder fire extinguisher with pressure gauge',
  },
  {
    id: 'car-batteries',
    number: '12',
    title: 'Car Batteries',
    category: 'auto-ac-fire',
    categoryLabel: 'Auto, AC & Fire',
    summary:
      'Maintenance-free and heavy-duty automotive battery supply with digital alternator/cranking tests, terminal cleaning, and urgent roadside or doorstep delivery.',
    deliverables: [
      'Sedan, SUV & commercial truck cells',
      'Alternator & voltage load test',
      'On-site fitment & delivery',
    ],
    turnaround: 'Express dispatch delivery',
    imageUrl: '/src/assets/images/service_car_shades_batteries_togic_sm_1796644137385.jpg',
    imageAlt: 'Black TOGIC TECHNOLOGIES automotive technician in branded uniform with heavy-duty car batteries beside a shaded SUV',
  },
  {
    id: 'car-shades',
    number: '13',
    title: 'Car Shades',
    category: 'auto-ac-fire',
    categoryLabel: 'Auto, AC & Fire',
    summary:
      'Engineered steel-frame cantilever and twin-post parking canopies covered with UV-stabilized, weather-resistant shade cloth tailored for homes and commercial lots.',
    deliverables: [
      'Galvanized & anti-rust steel trusses',
      'High-UV block waterproof fabric',
      'Single, double & fleet bay spans',
    ],
    turnaround: 'Custom site fabrication',
    imageUrl: '/src/assets/images/service_car_shades_batteries_togic_sm_1796644137385.jpg',
    imageAlt: 'Steel-framed waterproof car shade canopy with branded TOGIC TECHNOLOGIES technician and SUV',
  },
  {
    id: 'ac-installation-deliveries',
    number: '14',
    title: 'AC Installation & Deliveries',
    category: 'auto-ac-fire',
    categoryLabel: 'Auto, AC & Fire',
    summary:
      'Split-unit and commercial air conditioning installation, copper piping, vacuum pressure testing, scheduled coil servicing, plus reliable equipment deliveries.',
    deliverables: [
      'Split & cassette AC mounting',
      'Insulated copper line & drain setup',
      'Doorstep product & parts delivery',
    ],
    turnaround: 'Clean commissioning & delivery',
    imageUrl: '/src/assets/images/service_fire_safety_ac_1796642821044.jpg',
    imageAlt: 'Freshly mounted split-unit air conditioner with neat wall trunking',
  },
];

export const ENGINEERING_STANDARDS: EngineeringStandard[] = [
  {
    number: '01',
    title: 'On-Site Inspection & Load Audit',
    description:
      'Every electrical, solar, security, or shade project starts with physical measurements, wiring verification, and clear written scope before tools touch the wall.',
    metric: '100% Scoped',
  },
  {
    number: '02',
    title: 'Verified Hardware & Clean Routing',
    description:
      'From armoured perimeter cables and galvanized razor-wire brackets to micro-soldered logic boards, we install durable materials with tidy trunking.',
    metric: '14 Core Trades',
  },
  {
    number: '03',
    title: 'Stress Testing Before Handover',
    description:
      'We test energizer voltage, fire zones, inverter backup failover, AC refrigerant pressure, and device thermals on site—because we do not finish until we finish.',
    metric: 'Zero Shortcuts',
  },
  {
    number: '04',
    title: 'Direct Dispatch & Deliveries',
    description:
      'Need an urgent car battery, fire extinguisher refill, AC unit, or emergency software recovery? Reach our active phone lines directly for fast dispatch.',
    metric: '3 Direct Lines',
  },
];

export const DIVISIONS_OVERVIEW = [
  {
    id: 'it-cyber' as const,
    title: 'IT Hardware, Software & Cyber Defense',
    subtitle: 'Phone & Computer Repair · Software Works · Cyber Security',
    summary:
      'Precision device bench repair paired with business-grade network hardening, CCTV surveillance, and ongoing maintenance.',
    imageUrl: '/src/assets/images/service_cyber_cctv_togic_sm_1796644137218.jpg',
    imageAlt: 'Black TOGIC TECHNOLOGIES IT and cyber security engineer in branded uniform configuring network rack and CCTV monitor',
  },
  {
    id: 'security-fencing' as const,
    title: 'Perimeter Security & Automated Access',
    subtitle: 'Electric Fencing · Razor-Wire · Automatic Gates · Burglar Alarms',
    summary:
      'Layered physical and electronic boundary protection combining high-tensile deterrents, automated motors, and instant intrusion alerts.',
    imageUrl: '/src/assets/images/service_perimeter_security_1796642821153.jpg',
    imageAlt: 'Electric fence, razor-wire coils, and automatic sliding gate installation',
  },
  {
    id: 'power-solar' as const,
    title: 'Electrical Engineering & Solar Power',
    subtitle: 'Electrical Installations · Hybrid & Off-Grid Solar Systems',
    summary:
      'Safe power distribution, surge protection, and autonomous solar-battery installations engineered for uninterrupted uptime.',
    imageUrl: '/src/assets/images/service_solar_electrical_togic_sm_1796644137194.jpg',
    imageAlt: 'Black TOGIC TECHNOLOGIES solar and electrical engineer in branded uniform inspecting hybrid inverter and battery bank',
  },
  {
    id: 'auto-ac-fire' as const,
    title: 'Climate, Fire Safety, Automotive & Deliveries',
    subtitle: 'AC Installation · Fire Alarms & Extinguishers · Car Batteries · Car Shades',
    summary:
      'Essential facility protection, climate control, fabricated vehicle parking shades, and rapid doorstep product deliveries.',
    imageUrl: '/src/assets/images/service_car_shades_batteries_togic_sm_1796644137385.jpg',
    imageAlt: 'Black TOGIC TECHNOLOGIES automotive technician in branded uniform with car batteries under a steel car shade canopy',
  },
];
