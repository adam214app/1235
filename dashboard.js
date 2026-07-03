/* ============================
   مدرسة المنار - Dashboard Module
   ============================ */

const Dashboard = {
  charts: {},

  // Main render entry point
  async render() {
    const session = Utils.getSession();
    if (!session) return;
    switch (session.role) {
      case 'admin': await this.renderAdmin(); break;
      case 'teacher': await this.renderTeacher(); break;
      case 'student': await this.renderStudent(); break;
      case 'parent': await this.renderParent(); break;
    }
  },

  // Destroy existing charts
  destroyCharts() {
    Object.values(this.charts).forEach(c => { try { c.destroy(); } catch(e) {} });
    this.charts = {};
  },

  // ========== ADMIN DASHBOARD ==========
  async renderAdmin() {
    this.destroyCharts();
    const [students, teachers, classes, payments, attendance, feeStructures] = await Promise.all([
      DB.getAll('students'), DB.getAll('teachers'), DB.getAll('classes'),
      DB.getAll('payments'), DB.getAll('attendance'), DB.getAll('fee_structures')
    ]);

    const totalStudents = students.length;
    const totalTeachers = teachers.length;
    const totalClasses = classes.length;
    const totalRevenue = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const presentCount = attendance.filter(a => a.status === 'present').length;
    const totalAttendance = attendance.length;
    const attendanceRate = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0;

    let html = '';

    // Stat cards
    html += '<div class="stat-cards">';
    html += this._statCard('إجمالي الطلاب', totalStudents, 'blue', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>');
    html += this._statCard('إجمالي المدرسين', totalTeachers, 'green', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>');
    html += this._statCard('الفصول الدراسية', totalClasses, 'amber', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 1.1 2.7 2 6 2s6-0.9 6-2v-5"/></svg>');
    html += this._statCard('الإيرادات (ريال)', Utils.formatCurrency(totalRevenue), 'blue', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>');
    html += '</div>';

    // Charts row
    html += '<div class="chart-row">';
    html += '<div class="chart-card"><h4>نسبة الحضور حسب الفصل</h4><canvas id="chartAttendance"></canvas></div>';
    html += '<div class="chart-card"><h4>توزيع الطلاب حسب الصف</h4><canvas id="chartStudents"></canvas></div>';
    html += '</div>';

    // Revenue chart
    html += '<div class="chart-row">';
    html += '<div class="chart-card"><h4>الإيرادات الشهرية</h4><canvas id="chartRevenue"></canvas></div>';
    html += '<div class="chart-card"><h4>معدل الحضور العام</h4><canvas id="chartAttendanceRate"></canvas></div>';
    html += '</div>';

    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('لوحة التحكم');

    // Render charts
    setTimeout(() => {
      this._renderAttendanceByClass(attendance, classes, students);
      this._renderStudentDistribution(students, classes);
      this._renderRevenueChart(payments);
      this._renderAttendanceGauge(attendanceRate);
    }, 100);
  },

  // ========== TEACHER DASHBOARD ==========
  async renderTeacher() {
    this.destroyCharts();
    const session = Utils.getSession();
    const allClasses = await DB.getAll('classes');
    const allStudents = await DB.getAll('students');
    const allAttendance = await DB.getAll('attendance');
    const allSchedules = await DB.getAll('schedules');
    const allSubjects = await DB.getAll('subjects');
    const classSubjects = await DB.getAll('class_subjects');

    const teacherClasses = allClasses.filter(c => c.teacherId === session.userId);
    const teacherClassIds = teacherClasses.map(c => c.id);
    const teacherStudents = allStudents.filter(s => teacherClassIds.includes(s.classId));
    const today = new Date().getDay();
    const todaySchedule = allSchedules.filter(s => teacherClassIds.includes(s.classId) && s.dayOfWeek === today);

    let html = '<div class="stat-cards">';
    html += this._statCard('فصولي', teacherClasses.length, 'blue', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/></svg>');
    html += this._statCard('طلابي', teacherStudents.length, 'green', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>');
    html += this._statCard('حصص اليوم', todaySchedule.length, 'amber', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>');
    html += '</div>';

    // Today's schedule
    if (todaySchedule.length > 0) {
      html += '<div class="card" style="margin-bottom:20px;"><div class="card-header"><h4>جدول اليوم</h4></div><div class="card-body"><div class="table-container"><table><thead><tr><th>الفصل</th><th>الحصة</th><th>المادة</th><th>الفترة</th></tr></thead><tbody>';
      todaySchedule.sort((a, b) => a.period - b.period).forEach(s => {
        const cls = allClasses.find(c => c.id === s.classId);
        const subj = allSubjects.find(su => su.id === s.subjectId);
        html += '<tr><td>' + (cls ? cls.name : '-') + '</td><td>' + s.period + '</td><td>' + (subj ? subj.name : '-') + '</td><td>' + s.room + '</td></tr>';
      });
      html += '</tbody></table></div></div></div>';
    }

    // Attendance chart per class
    html += '<div class="chart-row"><div class="chart-card"><h4>نسبة الحضور في فصولي</h4><canvas id="chartTeacherAttendance"></canvas></div>';
    html += '<div class="chart-card"><h4>توزيع الطلاب</h4><canvas id="chartTeacherStudents"></canvas></div></div>';

    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('لوحة التحكم');

    setTimeout(() => {
      // Attendance by teacher's classes
      const classAttendance = teacherClasses.map(cls => {
        const classStudents = allStudents.filter(s => s.classId === cls.id);
        const classAtt = allAttendance.filter(a => classStudents.some(s => s.id === a.studentId));
        const present = classAtt.filter(a => a.status === 'present').length;
        return { name: cls.name, rate: classAtt.length > 0 ? Math.round((present / classAtt.length) * 100) : 0 };
      });

      if (classAttendance.length > 0) {
        const ctx = document.getElementById('chartTeacherAttendance');
        if (ctx) {
          this.charts.teacherAtt = new Chart(ctx, {
            type: 'bar',
            data: {
              labels: classAttendance.map(c => c.name),
              datasets: [{ label: 'نسبة الحضور %', data: classAttendance.map(c => c.rate), backgroundColor: '#16A34A', borderRadius: 8 }]
            },
            options: { responsive: true, scales: { y: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } }
          });
        }
      }

      // Student distribution
      const classStudentCounts = teacherClasses.map(cls => ({
        name: cls.name, count: allStudents.filter(s => s.classId === cls.id).length
      }));
      const ctx2 = document.getElementById('chartTeacherStudents');
      if (ctx2 && classStudentCounts.length > 0) {
        this.charts.teacherStud = new Chart(ctx2, {
          type: 'doughnut',
          data: {
            labels: classStudentCounts.map(c => c.name),
            datasets: [{ data: classStudentCounts.map(c => c.count), backgroundColor: ['#2563EB','#16A34A','#D97706','#DC2626','#8B5CF6','#EC4899'] }]
          },
          options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
        });
      }
    }, 100);
  },

  // ========== STUDENT DASHBOARD ==========
  async renderStudent() {
    this.destroyCharts();
    const session = Utils.getSession();
    const student = (await DB.getAll('students')).find(s => s.userId === session.userId);
    if (!student) { document.getElementById('contentArea').innerHTML = '<div class="empty-state"><h3>لا توجد بيانات</h3></div>'; return; }
    await this._renderPersonalDashboard(student);
  },

  // ========== PARENT DASHBOARD ==========
  async renderParent() {
    this.destroyCharts();
    const session = Utils.getSession();
    const parent = (await DB.getAll('parents')).find(p => p.userId === session.userId);
    if (!parent || !parent.students.length) {
      document.getElementById('contentArea').innerHTML = '<div class="empty-state"><h3>لا يوجد أبناء مسجلين</h3></div>';
      return;
    }

    const allStudents = await DB.getAll('students');
    const children = allStudents.filter(s => parent.students.includes(s.id));

    let html = '<h4 style="margin-bottom:16px;">أبنائي المسجلين</h4>';
    for (const child of children) {
      html += '<div class="card" style="margin-bottom:20px;">';
      html += '<div class="card-header"><h4>' + child.firstName + ' ' + child.lastName + '</h4></div>';
      html += '<div class="card-body" id="parentChild-' + child.id + '">';
      html += '<p style="text-align:center;color:var(--text-light);">جاري تحميل البيانات...</p>';
      html += '</div></div>';
    }

    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('لوحة التحكم');

    for (const child of children) {
      await this._renderPersonalDashboard(child, 'parentChild-' + child.id);
    }
  },

  // Shared personal dashboard for student/parent view
  async _renderPersonalDashboard(student, targetId) {
    const target = targetId ? document.getElementById(targetId) : document.getElementById('contentArea');
    if (!target && !targetId) return;
    if (targetId && !target) return;

    const [attendance, grades, payments, feeStructures, classes, subjects] = await Promise.all([
      DB.getByIndex('attendance', 'studentId', student.id),
      DB.getByIndex('grades', 'studentId', student.id),
      DB.getByIndex('payments', 'studentId', student.id),
      DB.getAll('fee_structures'),
      DB.getAll('classes'),
      DB.getAll('subjects')
    ]);

    const cls = classes.find(c => c.id === student.classId);
    const fee = feeStructures.find(f => f.classId === student.classId);
    const totalFees = fee ? fee.totalFees : 0;
    const totalPaid = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const remaining = totalFees - totalPaid;

    const presentCount = attendance.filter(a => a.status === 'present').length;
    const attendanceRate = attendance.length > 0 ? Math.round((presentCount / attendance.length) * 100) : 0;
    const absentCount = attendance.filter(a => a.status === 'absent').length;

    // Calculate overall percentage
    const gradeMap = {};
    grades.forEach(g => {
      if (!gradeMap[g.subjectId]) gradeMap[g.subjectId] = { earned: 0, max: 0 };
      gradeMap[g.subjectId].earned += g.score;
      gradeMap[g.subjectId].max += g.maxScore;
    });
    let totalEarned = 0, totalMax = 0;
    Object.values(gradeMap).forEach(g => { totalEarned += g.earned; totalMax += g.max; });
    const overallPct = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;

    let html = '';
    html += '<div class="stat-cards">';
    html += this._statCard('نسبة الحضور', Utils.formatPercent(attendanceRate), attendanceRate >= 85 ? 'green' : 'red', '');
    html += this._statCard('المعدل العام', Utils.formatPercent(overallPct), 'blue', '');
    html += this._statCard('الغياب', absentCount + ' أيام', absentCount > 5 ? 'red' : 'amber', '');
    html += this._statCard('المتبقي من الرسوم', Utils.formatCurrency(remaining), remaining <= 0 ? 'green' : 'red', '');
    html += '</div>';

    // Grades breakdown
    if (Object.keys(gradeMap).length > 0) {
      html += '<div class="chart-row"><div class="chart-card"><h4>الدرجات حسب المادة</h4><canvas id="chartGrades-' + student.id + '"></canvas></div>';
      html += '<div class="chart-card"><h4>نسبة الحضور الشهرية</h4><canvas id="chartMonthlyAtt-' + student.id + '"></canvas></div></div>';
    }

    if (targetId) {
      target.innerHTML = html;
    } else {
      document.getElementById('contentArea').innerHTML = html;
      App.setPageTitle('لوحة التحكم');
    }

    setTimeout(() => {
      // Grades chart
      const gradeCtx = document.getElementById('chartGrades-' + student.id);
      if (gradeCtx && Object.keys(gradeMap).length > 0) {
        const labels = Object.keys(gradeMap).map(sid => {
          const subj = subjects.find(s => s.id === sid);
          return subj ? subj.name : sid;
        });
        const percentages = Object.values(gradeMap).map(g => g.max > 0 ? Math.round((g.earned / g.max) * 100) : 0);
        this.charts['grades_' + student.id] = new Chart(gradeCtx, {
          type: 'bar',
          data: {
            labels,
            datasets: [{
              label: 'النسبة %', data: percentages,
              backgroundColor: percentages.map(p => p >= 80 ? '#16A34A' : p >= 60 ? '#D97706' : '#DC2626'),
              borderRadius: 8
            }]
          },
          options: { responsive: true, scales: { y: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } }
        });
      }

      // Monthly attendance
      const monthlyAttCtx = document.getElementById('chartMonthlyAtt-' + student.id);
      if (monthlyAttCtx) {
        const monthlyMap = {};
        attendance.forEach(a => {
          const month = a.date.substring(0, 7);
          if (!monthlyMap[month]) monthlyMap[month] = { total: 0, present: 0 };
          monthlyMap[month].total++;
          if (a.status === 'present') monthlyMap[month].present++;
        });
        const months = Object.keys(monthlyMap).sort();
        const rates = months.map(m => monthlyMap[m].total > 0 ? Math.round((monthlyMap[m].present / monthlyMap[m].total) * 100) : 0);
        if (months.length > 0) {
          this.charts['monthlyAtt_' + student.id] = new Chart(monthlyAttCtx, {
            type: 'line',
            data: {
              labels: months,
              datasets: [{ label: 'نسبة الحضور %', data: rates, borderColor: '#2563EB', backgroundColor: 'rgba(37,99,235,0.1)', fill: true, tension: 0.3 }]
            },
            options: { responsive: true, scales: { y: { beginAtZero: true, max: 100 } } }
          });
        }
      }
    }, 100);
  },

  // ========== CHART RENDERERS ==========

  _renderAttendanceByClass(attendance, classes, students) {
    const ctx = document.getElementById('chartAttendance');
    if (!ctx) return;
    const classAttendance = classes.map(cls => {
      const classStudents = students.filter(s => s.classId === cls.id);
      const classAtt = attendance.filter(a => classStudents.some(s => s.id === a.studentId));
      const present = classAtt.filter(a => a.status === 'present').length;
      return { name: cls.name, rate: classAtt.length > 0 ? Math.round((present / classAtt.length) * 100) : 0 };
    });
    this.charts.attendance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: classAttendance.map(c => c.name),
        datasets: [{
          label: 'نسبة الحضور %', data: classAttendance.map(c => c.rate),
          backgroundColor: classAttendance.map(c => c.rate >= 85 ? '#16A34A' : c.rate >= 70 ? '#D97706' : '#DC2626'),
          borderRadius: 8
        }]
      },
      options: { responsive: true, scales: { y: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } }
    });
  },

  _renderStudentDistribution(students, classes) {
    const ctx = document.getElementById('chartStudents');
    if (!ctx) return;
    const gradeCounts = {};
    students.forEach(s => {
      const cls = classes.find(c => c.id === s.classId);
      const grade = cls ? 'الصف ' + cls.grade : 'غير محدد';
      gradeCounts[grade] = (gradeCounts[grade] || 0) + 1;
    });
    this.charts.students = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: Object.keys(gradeCounts),
        datasets: [{ data: Object.values(gradeCounts), backgroundColor: ['#2563EB','#16A34A','#D97706','#DC2626','#8B5CF6','#EC4899'] }]
      },
      options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
    });
  },

  _renderRevenueChart(payments) {
    const ctx = document.getElementById('chartRevenue');
    if (!ctx) return;
    const monthlyMap = {};
    payments.forEach(p => {
      const month = p.paymentDate.substring(0, 7);
      monthlyMap[month] = (monthlyMap[month] || 0) + (p.amount || 0);
    });
    const months = Object.keys(monthlyMap).sort();
    const amounts = months.map(m => monthlyMap[m]);
    this.charts.revenue = new Chart(ctx, {
      type: 'line',
      data: {
        labels: months,
        datasets: [{ label: 'الإيرادات (ريال)', data: amounts, borderColor: '#2563EB', backgroundColor: 'rgba(37,99,235,0.1)', fill: true, tension: 0.3 }]
      },
      options: { responsive: true }
    });
  },

  _renderAttendanceGauge(rate) {
    const ctx = document.getElementById('chartAttendanceRate');
    if (!ctx) return;
    this.charts.gauge = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['حضور', 'غياب'],
        datasets: [{ data: [rate, 100 - rate], backgroundColor: ['#16A34A', '#E2E8F0'], borderWidth: 0 }]
      },
      options: {
        responsive: true, cutout: '75%',
        plugins: {
          legend: { display: false },
          tooltip: { enabled: false }
        }
      },
      plugins: [{
        id: 'centerText',
        afterDraw(chart) {
          const { ctx, chartArea: { width, height, top, left } } = chart;
          ctx.save();
          ctx.font = 'bold 28px Tajawal';
          ctx.fillStyle = '#1E293B';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(rate + '%', left + width / 2, top + height / 2);
          ctx.restore();
        }
      }]
    });
  },

  _statCard(label, value, colorClass, iconSvg) {
    return '<div class="stat-card"><div class="stat-icon ' + colorClass + '">' + (iconSvg || '') + '</div><div class="stat-info"><div class="stat-value">' + value + '</div><div class="stat-label">' + label + '</div></div></div>';
  }
};
