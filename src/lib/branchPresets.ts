import { BranchCode, BranchInfo, Faculty, Subject } from '@/types/timetable';

export const BRANCHES: BranchInfo[] = [
  { code: 'CSE', name: 'Computer Science & Engineering', shortDesc: 'Core Computing, AI & Systems' },
  { code: 'ISE', name: 'Information Science & Engineering', shortDesc: 'Software, Data & Cloud' },
  { code: 'ECE', name: 'Electronics & Communication Engg.', shortDesc: 'VLSI, Embedded & Signal Processing' },
  { code: 'EEE', name: 'Electrical & Electronics Engg.', shortDesc: 'Power Systems & Control' },
  { code: 'MECH', name: 'Mechanical Engineering', shortDesc: 'Thermodynamics, Design & Manufacturing' },
  { code: 'CIVIL', name: 'Civil Engineering', shortDesc: 'Structural, Geotech & Transportation' },
];

export const DEFAULT_SUBJECTS: Subject[] = [
  // ================= CSE (ODD: 1,3,5,7 & EVEN: 2,4,6,8) =================
  // CSE Sem 1
  { id: 'cse-1-1', branch: 'CSE', code: '22MAT11', name: 'Engineering Mathematics-I', semester: 1, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-1-2', branch: 'CSE', code: '22PHY12', name: 'Applied Physics for CSE', semester: 1, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-1-3', branch: 'CSE', code: '22POP13', name: 'Principles of Programming in C', semester: 1, credits: 3, isLab: false, labDuration: 2 },
  { id: 'cse-1-4', branch: 'CSE', code: '22ENG14', name: 'Communicative English', semester: 1, credits: 1, isLab: false, labDuration: 2 },
  { id: 'cse-1-l1', branch: 'CSE', code: '22PHYL16', name: 'Applied Physics Lab', semester: 1, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-1-l2', branch: 'CSE', code: '22POPL17', name: 'C Programming Lab', semester: 1, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-1-l3', branch: 'CSE', code: '22CADL18', name: 'Computer Aided Graphics Lab', semester: 1, credits: 1, isLab: true, labDuration: 2 },

  // CSE Sem 3
  { id: 'cse-3-1', branch: 'CSE', code: '22MAT31', name: 'Discrete Mathematics & Graph Theory', semester: 3, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-3-2', branch: 'CSE', code: '22CS32', name: 'Data Structures & Algorithms', semester: 3, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-3-3', branch: 'CSE', code: '22CS33', name: 'Digital Design & Computer Org', semester: 3, credits: 3, isLab: false, labDuration: 2 },
  { id: 'cse-3-4', branch: 'CSE', code: '22CS34', name: 'Operating Systems', semester: 3, credits: 3, isLab: false, labDuration: 2 },
  { id: 'cse-3-5', branch: 'CSE', code: '22UHV35', name: 'Universal Human Values', semester: 3, credits: 1, isLab: false, labDuration: 2 },
  { id: 'cse-3-l1', branch: 'CSE', code: '22CSL36', name: 'DSA Lab', semester: 3, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-3-l2', branch: 'CSE', code: '22CSL37', name: 'Digital Design Lab', semester: 3, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-3-l3', branch: 'CSE', code: '22CSL38', name: 'Operating Systems Lab', semester: 3, credits: 1, isLab: true, labDuration: 2 },

  // CSE Sem 5
  { id: 'cse-5-1', branch: 'CSE', code: '22CS51', name: 'Database Management Systems', semester: 5, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-5-2', branch: 'CSE', code: '22CS52', name: 'Computer Networks', semester: 5, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-5-3', branch: 'CSE', code: '22CS53', name: 'Automata & Compiler Design', semester: 5, credits: 3, isLab: false, labDuration: 2 },
  { id: 'cse-5-4', branch: 'CSE', code: '22CS54', name: 'Software Engineering', semester: 5, credits: 3, isLab: false, labDuration: 2 },
  { id: 'cse-5-5', branch: 'CSE', code: '22RM55', name: 'Research Methodology & IPR', semester: 5, credits: 1, isLab: false, labDuration: 2 },
  { id: 'cse-5-l1', branch: 'CSE', code: '22CSL56', name: 'DBMS Lab', semester: 5, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-5-l2', branch: 'CSE', code: '22CSL57', name: 'Computer Networks Lab', semester: 5, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-5-l3', branch: 'CSE', code: '22CSL58', name: 'Full Stack Web Lab', semester: 5, credits: 1, isLab: true, labDuration: 2 },

  // CSE Sem 7
  { id: 'cse-7-1', branch: 'CSE', code: '22CS71', name: 'Artificial Intelligence & ML', semester: 7, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-7-2', branch: 'CSE', code: '22CS72', name: 'Cloud Computing & DevOps', semester: 7, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-7-3', branch: 'CSE', code: '22CS73', name: 'Cryptography & Network Security', semester: 7, credits: 3, isLab: false, labDuration: 2 },
  { id: 'cse-7-4', branch: 'CSE', code: '22CS74', name: 'Big Data Analytics', semester: 7, credits: 3, isLab: false, labDuration: 2 },
  { id: 'cse-7-5', branch: 'CSE', code: '22SEM75', name: 'Technical Seminar', semester: 7, credits: 1, isLab: false, labDuration: 2 },
  { id: 'cse-7-l1', branch: 'CSE', code: '22CSL76', name: 'AI & ML Lab', semester: 7, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-7-l2', branch: 'CSE', code: '22CSL77', name: 'Cloud & DevOps Lab', semester: 7, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-7-l3', branch: 'CSE', code: '22CSL78', name: 'Major Project Phase-1 Lab', semester: 7, credits: 1, isLab: true, labDuration: 2 },

  // CSE EVEN Semesters (2, 4, 6, 8)
  { id: 'cse-2-1', branch: 'CSE', code: '22MAT21', name: 'Engineering Mathematics-II', semester: 2, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-2-2', branch: 'CSE', code: '22CHE22', name: 'Engineering Chemistry', semester: 2, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-2-3', branch: 'CSE', code: '22PYT23', name: 'Python Programming', semester: 2, credits: 3, isLab: false, labDuration: 2 },
  { id: 'cse-2-4', branch: 'CSE', code: '22CON24', name: 'Constitution of India', semester: 2, credits: 1, isLab: false, labDuration: 2 },
  { id: 'cse-2-l1', branch: 'CSE', code: '22CHEL26', name: 'Chemistry Lab', semester: 2, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-2-l2', branch: 'CSE', code: '22PYTL27', name: 'Python Programming Lab', semester: 2, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-2-l3', branch: 'CSE', code: '22IOTL28', name: 'IoT & Innovation Lab', semester: 2, credits: 1, isLab: true, labDuration: 2 },

  { id: 'cse-4-1', branch: 'CSE', code: '22CS41', name: 'Design & Analysis of Algorithms', semester: 4, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-4-2', branch: 'CSE', code: '22CS42', name: 'Microcontrollers & Embedded Sys', semester: 4, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-4-3', branch: 'CSE', code: '22CS43', name: 'Object Oriented Java', semester: 4, credits: 3, isLab: false, labDuration: 2 },
  { id: 'cse-4-4', branch: 'CSE', code: '22BIO44', name: 'Biology for Engineers', semester: 4, credits: 1, isLab: false, labDuration: 2 },
  { id: 'cse-4-l1', branch: 'CSE', code: '22CSL46', name: 'Algorithms Lab', semester: 4, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-4-l2', branch: 'CSE', code: '22CSL47', name: 'Microcontrollers Lab', semester: 4, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-4-l3', branch: 'CSE', code: '22CSL48', name: 'Java OOPS Lab', semester: 4, credits: 1, isLab: true, labDuration: 2 },

  { id: 'cse-6-1', branch: 'CSE', code: '22CS61', name: 'Machine Learning', semester: 6, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-6-2', branch: 'CSE', code: '22CS62', name: 'Distributed Systems', semester: 6, credits: 4, isLab: false, labDuration: 2 },
  { id: 'cse-6-3', branch: 'CSE', code: '22CS63', name: 'Computer Graphics & Vision', semester: 6, credits: 3, isLab: false, labDuration: 2 },
  { id: 'cse-6-4', branch: 'CSE', code: '22ENV64', name: 'Environmental Studies', semester: 6, credits: 1, isLab: false, labDuration: 2 },
  { id: 'cse-6-l1', branch: 'CSE', code: '22CSL66', name: 'Machine Learning Lab', semester: 6, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-6-l2', branch: 'CSE', code: '22CSL67', name: 'Distributed Systems Lab', semester: 6, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-6-l3', branch: 'CSE', code: '22CSL68', name: 'Mini Project Lab', semester: 6, credits: 1, isLab: true, labDuration: 2 },

  { id: 'cse-8-1', branch: 'CSE', code: '22CS81', name: 'Deep Learning & GenAI', semester: 8, credits: 3, isLab: false, labDuration: 2 },
  { id: 'cse-8-2', branch: 'CSE', code: '22CS82', name: 'Blockchain Architecture', semester: 8, credits: 3, isLab: false, labDuration: 2 },
  { id: 'cse-8-3', branch: 'CSE', code: '22INT83', name: 'Industry Internship Seminar', semester: 8, credits: 1, isLab: false, labDuration: 2 },
  { id: 'cse-8-l1', branch: 'CSE', code: '22CSL86', name: 'Major Project Phase-2 Lab', semester: 8, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-8-l2', branch: 'CSE', code: '22CSL87', name: 'GenAI Capstone Lab', semester: 8, credits: 1, isLab: true, labDuration: 2 },
  { id: 'cse-8-l3', branch: 'CSE', code: '22CSL88', name: 'Technical Viva Lab', semester: 8, credits: 1, isLab: true, labDuration: 2 },

  // ================= ECE (ODD: 1, 3, 5, 7) =================
  { id: 'ece-1-1', branch: 'ECE', code: '22MAT11', name: 'Engineering Mathematics-I', semester: 1, credits: 4, isLab: false, labDuration: 2 },
  { id: 'ece-1-2', branch: 'ECE', code: '22ELN12', name: 'Basic Electronics', semester: 1, credits: 4, isLab: false, labDuration: 2 },
  { id: 'ece-1-3', branch: 'ECE', code: '22PHY13', name: 'Solid State Physics', semester: 1, credits: 3, isLab: false, labDuration: 2 },
  { id: 'ece-1-4', branch: 'ECE', code: '22ENG14', name: 'Technical English', semester: 1, credits: 1, isLab: false, labDuration: 2 },
  { id: 'ece-1-l1', branch: 'ECE', code: '22ELNL16', name: 'Basic Electronics Lab', semester: 1, credits: 1, isLab: true, labDuration: 2 },
  { id: 'ece-1-l2', branch: 'ECE', code: '22PHYL17', name: 'Physics Lab', semester: 1, credits: 1, isLab: true, labDuration: 2 },
  { id: 'ece-1-l3', branch: 'ECE', code: '22CADL18', name: 'PCB & CAD Lab', semester: 1, credits: 1, isLab: true, labDuration: 2 },

  { id: 'ece-3-1', branch: 'ECE', code: '22EC31', name: 'Network Analysis', semester: 3, credits: 4, isLab: false, labDuration: 2 },
  { id: 'ece-3-2', branch: 'ECE', code: '22EC32', name: 'Analog Electronic Circuits', semester: 3, credits: 4, isLab: false, labDuration: 2 },
  { id: 'ece-3-3', branch: 'ECE', code: '22EC33', name: 'Digital System Design', semester: 3, credits: 3, isLab: false, labDuration: 2 },
  { id: 'ece-3-4', branch: 'ECE', code: '22UHV35', name: 'Universal Human Values', semester: 3, credits: 1, isLab: false, labDuration: 2 },
  { id: 'ece-3-l1', branch: 'ECE', code: '22ECL36', name: 'Analog Circuits Lab', semester: 3, credits: 1, isLab: true, labDuration: 2 },
  { id: 'ece-3-l2', branch: 'ECE', code: '22ECL37', name: 'Digital Verilog Lab', semester: 3, credits: 1, isLab: true, labDuration: 2 },
  { id: 'ece-3-l3', branch: 'ECE', code: '22ECL38', name: 'Circuit Simulation Lab', semester: 3, credits: 1, isLab: true, labDuration: 2 },

  { id: 'ece-5-1', branch: 'ECE', code: '22EC51', name: 'Digital Signal Processing', semester: 5, credits: 4, isLab: false, labDuration: 2 },
  { id: 'ece-5-2', branch: 'ECE', code: '22EC52', name: 'Microprocessors & ARM', semester: 5, credits: 4, isLab: false, labDuration: 2 },
  { id: 'ece-5-3', branch: 'ECE', code: '22EC53', name: 'Control Systems', semester: 5, credits: 3, isLab: false, labDuration: 2 },
  { id: 'ece-5-4', branch: 'ECE', code: '22RM55', name: 'Research Methodology', semester: 5, credits: 1, isLab: false, labDuration: 2 },
  { id: 'ece-5-l1', branch: 'ECE', code: '22ECL56', name: 'DSP MATLAB Lab', semester: 5, credits: 1, isLab: true, labDuration: 2 },
  { id: 'ece-5-l2', branch: 'ECE', code: '22ECL57', name: 'ARM Embedded Lab', semester: 5, credits: 1, isLab: true, labDuration: 2 },
  { id: 'ece-5-l3', branch: 'ECE', code: '22ECL58', name: 'Communication Lab', semester: 5, credits: 1, isLab: true, labDuration: 2 },

  { id: 'ece-7-1', branch: 'ECE', code: '22EC71', name: 'VLSI Design', semester: 7, credits: 4, isLab: false, labDuration: 2 },
  { id: 'ece-7-2', branch: 'ECE', code: '22EC72', name: 'Wireless & 5G Communication', semester: 7, credits: 4, isLab: false, labDuration: 2 },
  { id: 'ece-7-3', branch: 'ECE', code: '22EC73', name: 'Microwave & Antennas', semester: 7, credits: 3, isLab: false, labDuration: 2 },
  { id: 'ece-7-4', branch: 'ECE', code: '22SEM75', name: 'Technical Seminar', semester: 7, credits: 1, isLab: false, labDuration: 2 },
  { id: 'ece-7-l1', branch: 'ECE', code: '22ECL76', name: 'VLSI Cadence Lab', semester: 7, credits: 1, isLab: true, labDuration: 2 },
  { id: 'ece-7-l2', branch: 'ECE', code: '22ECL77', name: 'RF & Microwave Lab', semester: 7, credits: 1, isLab: true, labDuration: 2 },
  { id: 'ece-7-l3', branch: 'ECE', code: '22ECL78', name: 'Major Project Lab', semester: 7, credits: 1, isLab: true, labDuration: 2 },
];

export const DEFAULT_FACULTY: Faculty[] = [
  // CSE Faculty
  { id: 'f1', branch: 'CSE', empId: 'CSE01', name: 'Dr. Ramesh Kumar', designation: 'Professor', priority1: '22CS51', priority2: '22CSL56', priority3: '22CS41' },
  { id: 'f2', branch: 'CSE', empId: 'CSE02', name: 'Prof. Anitha Nair', designation: 'Assoc. Prof', priority1: '22CS32', priority2: '22CSL36', priority3: '22CSL46' },
  { id: 'f3', branch: 'CSE', empId: 'CSE03', name: 'Dr. Suresh Babu', designation: 'Professor', priority1: '22CS71', priority2: '22CSL76', priority3: '22CS61' },
  { id: 'f4', branch: 'CSE', empId: 'CSE04', name: 'Prof. Deepa Rao', designation: 'Asst. Prof', priority1: '22CS52', priority2: '22CSL57', priority3: '22CS62' },
  { id: 'f5', branch: 'CSE', empId: 'CSE05', name: 'Prof. Karthik Hegde', designation: 'Asst. Prof', priority1: '22CS34', priority2: '22CSL38', priority3: '22CS42' },
  { id: 'f6', branch: 'CSE', empId: 'CSE06', name: 'Dr. Meena Kumari', designation: 'Professor', priority1: '22MAT11', priority2: '22MAT31', priority3: '22MAT21' },
  { id: 'f7', branch: 'CSE', empId: 'CSE07', name: 'Prof. Vinay Sharma', designation: 'Asst. Prof', priority1: '22PHY12', priority2: '22PHYL16', priority3: '22CHE22' },
  { id: 'f8', branch: 'CSE', empId: 'CSE08', name: 'Prof. Sneha Patil', designation: 'Asst. Prof', priority1: '22CS33', priority2: '22CSL37', priority3: '22CS43' },
  { id: 'f9', branch: 'CSE', empId: 'CSE09', name: 'Prof. Arvind Joshi', designation: 'Assoc. Prof', priority1: '22CS72', priority2: '22CSL77', priority3: '22CSL58' },
  { id: 'f10', branch: 'CSE', empId: 'CSE10', name: 'Prof. Priya Menon', designation: 'Asst. Prof', priority1: '22POP13', priority2: '22POPL17', priority3: '22PYT23' },
  { id: 'f11', branch: 'CSE', empId: 'CSE11', name: 'Dr. Harish Gowda', designation: 'Professor', priority1: '22CS73', priority2: '22CSL78', priority3: '22CS81' },
  { id: 'f12', branch: 'CSE', empId: 'CSE12', name: 'Prof. Kavitha Shetty', designation: 'Asst. Prof', priority1: '22CS53', priority2: '22CS54', priority3: '22CS63' },

  // ECE Faculty
  { id: 'ef1', branch: 'ECE', empId: 'ECE01', name: 'Dr. Prakash Murthy', designation: 'Professor', priority1: '22EC51', priority2: '22ECL56', priority3: '22EC31' },
  { id: 'ef2', branch: 'ECE', empId: 'ECE02', name: 'Prof. Shalini Rao', designation: 'Assoc. Prof', priority1: '22EC71', priority2: '22ECL76', priority3: '22EC33' },
  { id: 'ef3', branch: 'ECE', empId: 'ECE03', name: 'Dr. Venkatesh Pai', designation: 'Professor', priority1: '22EC72', priority2: '22ECL77', priority3: '22EC53' },
  { id: 'ef4', branch: 'ECE', empId: 'ECE04', name: 'Prof. Manjunath K', designation: 'Asst. Prof', priority1: '22EC32', priority2: '22ECL36', priority3: '22ELN12' },
  { id: 'ef5', branch: 'ECE', empId: 'ECE05', name: 'Prof. Divya Bhat', designation: 'Asst. Prof', priority1: '22EC52', priority2: '22ECL57', priority3: '22ECL37' },
  { id: 'ef6', branch: 'ECE', empId: 'ECE06', name: 'Dr. Nandini Iyer', designation: 'Professor', priority1: '22MAT11', priority2: '22PHY13', priority3: '22PHYL17' },
  { id: 'ef7', branch: 'ECE', empId: 'ECE07', name: 'Prof. Rakesh Verma', designation: 'Asst. Prof', priority1: '22EC73', priority2: '22ECL78', priority3: '22ECL58' },
  { id: 'ef8', branch: 'ECE', empId: 'ECE08', name: 'Prof. Swathi Kulkarni', designation: 'Asst. Prof', priority1: '22ELN12', priority2: '22ELNL16', priority3: '22CADL18' },
];

// Helper to auto-seed any branch that doesn't have pre-filled subjects yet
export function generateStarterCurriculumForBranch(branch: BranchCode): Subject[] {
  const sems = [1, 2, 3, 4, 5, 6, 7, 8];
  const generated: Subject[] = [];
  sems.forEach((sem) => {
    generated.push(
      { id: `${branch}-${sem}-1`, branch, code: `22${branch}${sem}1`, name: `${branch} Core Theory I (Sem ${sem})`, semester: sem, credits: 4, isLab: false, labDuration: 2 },
      { id: `${branch}-${sem}-2`, branch, code: `22${branch}${sem}2`, name: `${branch} Core Theory II (Sem ${sem})`, semester: sem, credits: 4, isLab: false, labDuration: 2 },
      { id: `${branch}-${sem}-3`, branch, code: `22${branch}${sem}3`, name: `${branch} Professional Elective (Sem ${sem})`, semester: sem, credits: 3, isLab: false, labDuration: 2 },
      { id: `${branch}-${sem}-4`, branch, code: `22${branch}${sem}4`, name: `${branch} Ability Enhancement (Sem ${sem})`, semester: sem, credits: 1, isLab: false, labDuration: 2 },
      { id: `${branch}-${sem}-l1`, branch, code: `22${branch}L${sem}6`, name: `${branch} Core Lab 1 (Sem ${sem})`, semester: sem, credits: 1, isLab: true, labDuration: 2 },
      { id: `${branch}-${sem}-l2`, branch, code: `22${branch}L${sem}7`, name: `${branch} Core Lab 2 (Sem ${sem})`, semester: sem, credits: 1, isLab: true, labDuration: 2 },
      { id: `${branch}-${sem}-l3`, branch, code: `22${branch}L${sem}8`, name: `${branch} Simulation / Project Lab 3 (Sem ${sem})`, semester: sem, credits: 1, isLab: true, labDuration: 2 }
    );
  });
  return generated;
}