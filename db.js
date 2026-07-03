/* ============================
   مدرسة المنار - Database Layer (IndexedDB)
   ============================ */

const DB = {
  NAME: 'AlManarSchoolDB',
  VERSION: 2,
  db: null,

  // Initialize database
  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.NAME, this.VERSION);

      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        const stores = [
          { name: 'users', key: 'id', indexes: ['username', 'role'] },
          { name: 'students', key: 'id', indexes: ['classId', 'parentId', 'status'] },
          { name: 'teachers', key: 'id', indexes: ['userId', 'specialization'] },
          { name: 'parents', key: 'id', indexes: ['userId'] },
          { name: 'classes', key: 'id', indexes: ['grade', 'teacherId', 'academicYear'] },
          { name: 'subjects', key: 'id', indexes: ['gradeLevel'] },
          { name: 'class_subjects', key: 'id', indexes: ['classId', 'subjectId', 'teacherId'] },
          { name: 'schedules', key: 'id', indexes: ['classId', 'teacherId', 'dayOfWeek'] },
          { name: 'attendance', key: 'id', indexes: ['studentId', 'date', 'classId', 'status'] },
          { name: 'grades', key: 'id', indexes: ['studentId', 'subjectId', 'type', 'term', 'academicYear'] },
          { name: 'certificates', key: 'id', indexes: ['studentId', 'term', 'academicYear'] },
          { name: 'payments', key: 'id', indexes: ['studentId', 'paymentDate'] },
          { name: 'fee_structures', key: 'id', indexes: ['classId', 'term'] },
          { name: 'notifications', key: 'id', indexes: ['userId', 'isRead', 'createdAt'] },
          { name: 'settings', key: 'id' }
        ];

        stores.forEach(store => {
          if (!db.objectStoreNames.contains(store.name)) {
            const os = db.createObjectStore(store.name, { keyPath: store.key });
            if (store.indexes) {
              store.indexes.forEach(idx => {
                try { os.createIndex(idx, idx, { unique: false }); } catch(e) {}
              });
            }
          }
        });
      };

      request.onsuccess = (e) => {
        this.db = e.target.result;
        this.seedData().then(() => resolve()).catch(() => resolve());
      };

      request.onerror = (e) => {
        console.error('IndexedDB error:', e.target.error);
        reject(e.target.error);
      };
    });
  },

  // Generic CRUD operations
  async add(storeName, data) {
    if (!data.id) data.id = Utils.generateId();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const request = store.add(data);
      request.onsuccess = () => resolve(data);
      request.onerror = () => reject(request.error);
    });
  },

  async put(storeName, data) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const request = store.put(data);
      request.onsuccess = () => resolve(data);
      request.onerror = () => reject(request.error);
    });
  },

  async get(storeName, id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async getAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async delete(storeName, id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  async getByIndex(storeName, indexName, value) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const index = store.index(indexName);
      const request = index.getAll(value);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async count(storeName) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const request = store.count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async clear(storeName) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const request = store.clear();
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  // Seed demo data
  async seedData() {
    // Check if already seeded
    const settings = await this.getAll('settings');
    if (settings.length > 0) return;

    const academicYear = '2025-2026';

    // Users
    const users = [
      { id: 'u1', username: 'admin', password: '123456', role: 'admin', fullName: 'أحمد المدير', phone: '0500000001', email: 'admin@almanar.sa', avatar: '' },
      { id: 'u2', username: 'teacher1', password: '123456', role: 'teacher', fullName: 'محمد المعلم', phone: '0500000002', email: 'm.teacher@almanar.sa', avatar: '' },
      { id: 'u3', username: 'teacher2', password: '123456', role: 'teacher', fullName: 'خالد الشمري', phone: '0500000003', email: 'k.shamri@almanar.sa', avatar: '' },
      { id: 'u4', username: 'teacher3', password: '123456', role: 'teacher', fullName: 'فاطمة الزهراني', phone: '0500000004', email: 'f.zahrani@almanar.sa', avatar: '' },
      { id: 'u5', username: 'student1', password: '123456', role: 'student', fullName: 'عمر القحطاني', phone: '0500000005', email: '', avatar: '' },
      { id: 'u6', username: 'student2', password: '123456', role: 'student', fullName: 'سارة الدوسري', phone: '0500000006', email: '', avatar: '' },
      { id: 'u7', username: 'student3', password: '123456', role: 'student', fullName: 'نورة العتيبي', phone: '0500000007', email: '', avatar: '' },
      { id: 'u8', username: 'student4', password: '123456', role: 'student', fullName: 'عبدالله الحربي', phone: '0500000008', email: '', avatar: '' },
      { id: 'u9', username: 'parent1', password: '123456', role: 'parent', fullName: 'خالد القحطاني', phone: '0500000009', email: 'k.q@email.com', avatar: '' },
      { id: 'u10', username: 'parent2', password: '123456', role: 'parent', fullName: 'منى الدوسري', phone: '0500000010', email: 'm.d@email.com', avatar: '' },
    ];

    // Classes
    const classes = [
      { id: 'c1', name: 'الصف الأول - أ', grade: 1, section: 'أ', capacity: 30, teacherId: 'u2', academicYear },
      { id: 'c2', name: 'الصف الأول - ب', grade: 1, section: 'ب', capacity: 30, teacherId: 'u3', academicYear },
      { id: 'c3', name: 'الصف الثاني - أ', grade: 2, section: 'أ', capacity: 30, teacherId: 'u4', academicYear },
      { id: 'c4', name: 'الصف الثالث - أ', grade: 3, section: 'أ', capacity: 25, teacherId: 'u2', academicYear },
    ];

    // Parents
    const parents = [
      { id: 'p1', userId: 'u9', students: ['s1', 's2'], phone: '0500000009', address: 'الرياض - حي النخيل', relation: 'والد' },
      { id: 'p2', userId: 'u10', students: ['s3', 's4'], phone: '0500000010', address: 'الرياض - حي الورود', relation: 'والدة' },
    ];

    // Students
    const students = [
      { id: 's1', firstName: 'عمر', lastName: 'القحطاني', birthDate: '2015-03-15', classId: 'c3', parentId: 'p1', photo: '', status: 'active', enrollmentDate: '2024-08-25', userId: 'u5' },
      { id: 's2', firstName: 'سارة', lastName: 'الدوسري', birthDate: '2016-07-20', classId: 'c1', parentId: 'p1', photo: '', status: 'active', enrollmentDate: '2025-08-25', userId: 'u6' },
      { id: 's3', firstName: 'نورة', lastName: 'العتيبي', birthDate: '2015-11-08', classId: 'c3', parentId: 'p2', photo: '', status: 'active', enrollmentDate: '2024-08-25', userId: 'u7' },
      { id: 's4', firstName: 'عبدالله', lastName: 'الحربي', birthDate: '2014-05-03', classId: 'c4', parentId: 'p2', photo: '', status: 'active', enrollmentDate: '2023-08-25', userId: 'u8' },
      { id: 's5', firstName: 'ليلى', lastName: 'المطيري', birthDate: '2015-01-12', classId: 'c2', parentId: 'p1', photo: '', status: 'active', enrollmentDate: '2025-08-25' },
      { id: 's6', firstName: 'فيصل', lastName: 'الشمري', birthDate: '2014-09-25', classId: 'c4', parentId: 'p2', photo: '', status: 'active', enrollmentDate: '2023-08-25' },
    ];

    // Teachers
    const teachers = [
      { id: 't1', userId: 'u2', specialization: 'رياضيات', subjects: ['sub1', 'sub4'], phone: '0500000002', address: 'الرياض', hireDate: '2020-08-15' },
      { id: 't2', userId: 'u3', specialization: 'علوم', subjects: ['sub2', 'sub5'], phone: '0500000003', address: 'الرياض', hireDate: '2021-08-15' },
      { id: 't3', userId: 'u4', specialization: 'لغة عربية', subjects: ['sub3', 'sub6'], phone: '0500000004', address: 'الرياض', hireDate: '2019-08-15' },
    ];

    // Subjects
    const subjects = [
      { id: 'sub1', name: 'الرياضيات', code: 'MATH101', description: 'مادة الرياضيات الأساسية', gradeLevel: 0 },
      { id: 'sub2', name: 'العلوم', code: 'SCI101', description: 'مادة العلوم العامة', gradeLevel: 0 },
      { id: 'sub3', name: 'اللغة العربية', code: 'ARB101', description: 'اللغة العربية - قراءة وكتابة', gradeLevel: 0 },
      { id: 'sub4', name: 'التربية الإسلامية', code: 'ISL101', description: 'القرآن الكريم والتوحيد', gradeLevel: 0 },
      { id: 'sub5', name: 'اللغة الإنجليزية', code: 'ENG101', description: 'اللغة الإنجليزية أساسي', gradeLevel: 0 },
      { id: 'sub6', name: 'التربية الفنية', code: 'ART101', description: 'الرسم والأشغال الفنية', gradeLevel: 0 },
    ];

    // Class-Subject-Teacher assignments
    const classSubjects = [
      { id: 'cs1', classId: 'c1', subjectId: 'sub1', teacherId: 't1' },
      { id: 'cs2', classId: 'c1', subjectId: 'sub2', teacherId: 't2' },
      { id: 'cs3', classId: 'c1', subjectId: 'sub3', teacherId: 't3' },
      { id: 'cs4', classId: 'c1', subjectId: 'sub4', teacherId: 't1' },
      { id: 'cs5', classId: 'c1', subjectId: 'sub5', teacherId: 't2' },
      { id: 'cs6', classId: 'c1', subjectId: 'sub6', teacherId: 't3' },
      { id: 'cs7', classId: 'c2', subjectId: 'sub1', teacherId: 't1' },
      { id: 'cs8', classId: 'c2', subjectId: 'sub2', teacherId: 't2' },
      { id: 'cs9', classId: 'c2', subjectId: 'sub3', teacherId: 't3' },
      { id: 'cs10', classId: 'c3', subjectId: 'sub1', teacherId: 't1' },
      { id: 'cs11', classId: 'c3', subjectId: 'sub2', teacherId: 't2' },
      { id: 'cs12', classId: 'c3', subjectId: 'sub3', teacherId: 't3' },
      { id: 'cs13', classId: 'c4', subjectId: 'sub1', teacherId: 't1' },
      { id: 'cs14', classId: 'c4', subjectId: 'sub2', teacherId: 't2' },
      { id: 'cs15', classId: 'c4', subjectId: 'sub3', teacherId: 't3' },
    ];

    // Schedules (sample weekly schedule)
    const schedules = [];
    const weekDays = [0, 1, 2, 3, 4]; // Sun-Thu
    const periods = [1, 2, 3, 4, 5, 6, 7];
    let schId = 0;
    classSubjects.forEach(cs => {
      const day = weekDays[Math.floor(Math.random() * weekDays.length)];
      const period = periods[schId % periods.length];
      schedules.push({
        id: 'sch' + (++schId),
        classId: cs.classId,
        dayOfWeek: day,
        period: period,
        subjectId: cs.subjectId,
        teacherId: cs.teacherId,
        room: 'فصل ' + (100 + (schId % 20))
      });
    });

    // Attendance records (sample)
    const attendance = [];
    const today = new Date();
    for (let d = 0; d < 30; d++) {
      const date = new Date(today);
      date.setDate(date.getDate() - d);
      if (date.getDay() === 5 || date.getDay() === 6) continue; // Skip Fri/Sat
      const dateStr = date.toISOString().split('T')[0];
      students.forEach(st => {
        const rand = Math.random();
        const status = rand > 0.85 ? 'absent' : (rand > 0.75 ? 'late' : 'present');
        attendance.push({
          id: 'att' + dateStr.replace(/-/g, '') + st.id,
          studentId: st.id,
          classId: st.classId,
          date: dateStr,
          status: status,
          recordedBy: 'u2'
        });
      });
    }

    // Grades (sample)
    const grades = [];
    students.forEach(st => {
      const gradeSubjects = classSubjects.filter(cs => cs.classId === st.classId);
      gradeSubjects.forEach(cs => {
        ['exam', 'homework', 'participation', 'final'].forEach(type => {
          const maxScore = type === 'final' ? 40 : 20;
          const score = Math.floor(Math.random() * maxScore * 0.6) + Math.floor(maxScore * 0.2);
          grades.push({
            id: Utils.generateId(),
            studentId: st.id,
            subjectId: cs.subjectId,
            type: type,
            score: score,
            maxScore: maxScore,
            term: 1,
            academicYear: academicYear
          });
        });
      });
    });

    // Fee structures
    const feeStructures = [
      { id: 'fs1', classId: 'c1', totalFees: 15000, term: 1, academicYear, installmentAllowed: true },
      { id: 'fs2', classId: 'c2', totalFees: 15000, term: 1, academicYear, installmentAllowed: true },
      { id: 'fs3', classId: 'c3', totalFees: 18000, term: 1, academicYear, installmentAllowed: true },
      { id: 'fs4', classId: 'c4', totalFees: 20000, term: 1, academicYear, installmentAllowed: true },
    ];

    // Payments (sample)
    const payments = [];
    students.forEach(st => {
      const fee = feeStructures.find(f => f.classId === st.classId);
      if (fee) {
        payments.push({
          id: Utils.generateId(),
          studentId: st.id,
          amount: fee.totalFees * 0.5,
          paymentDate: '2025-09-15',
          method: 'transfer',
          receiptNo: 'REC-' + Math.floor(Math.random() * 9000 + 1000),
          notes: 'القسط الأول'
        });
        payments.push({
          id: Utils.generateId(),
          studentId: st.id,
          amount: fee.totalFees * 0.3,
          paymentDate: '2025-12-10',
          method: 'cash',
          receiptNo: 'REC-' + Math.floor(Math.random() * 9000 + 1000),
          notes: 'القسط الثاني'
        });
      }
    });

    // Settings records
    const settingRecords = [
      { id: 'schoolName', key: 'schoolName', value: 'مدرسة المنار' },
      { id: 'academicYear', key: 'academicYear', value: academicYear },
      { id: 'currentTerm', key: 'currentTerm', value: '1' },
      { id: 'absenceThreshold', key: 'absenceThreshold', value: '15' },
    ];

    // Seed all data
    const allData = [
      { store: 'users', data: users },
      { store: 'classes', data: classes },
      { store: 'parents', data: parents },
      { store: 'students', data: students },
      { store: 'teachers', data: teachers },
      { store: 'subjects', data: subjects },
      { store: 'class_subjects', data: classSubjects },
      { store: 'schedules', data: schedules },
      { store: 'attendance', data: attendance },
      { store: 'grades', data: grades },
      { store: 'fee_structures', data: feeStructures },
      { store: 'payments', data: payments },
      { store: 'settings', data: settingRecords },
    ];

    for (const item of allData) {
      for (const record of item.data) {
        try { await this.add(item.store, record); } catch(e) { /* skip duplicates */ }
      }
    }

    console.log('Seed data loaded successfully!');
  }
};
