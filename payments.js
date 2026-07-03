/* ============================
   مدرسة المنار - Payments & Fees Module
   ============================ */

const Payments = {

  // ========== FEE STRUCTURE (Admin) ==========
  async renderFeeStructure() {
    const session = Utils.getSession();
    if (session.role !== 'admin') { App.navigate('dashboard'); return; }

    const feeStructures = await DB.getAll('fee_structures');
    const classes = await DB.getAll('classes');

    let html = '<div class="card"><div class="card-header"><h3>الرسوم الدراسية</h3>';
    html += '<button class="btn btn-primary" onclick="Payments.showFeeModal()">إضافة رسوم</button>';
    html += '</div><div class="card-body"><div class="table-container"><table><thead><tr><th>#</th><th>الفصل</th><th>العام الدراسي</th><th>الفصل الدراسي</th><th>الرسوم (ريال)</th><th>التقسيط</th><th>إجراءات</th></tr></thead><tbody>';

    feeStructures.forEach((fs, i) => {
      const cls = classes.find(c => c.id === fs.classId);
      html += '<tr><td>' + (i + 1) + '</td><td>' + (cls ? cls.name : '-') + '</td><td>' + fs.academicYear + '</td><td>الفصل ' + fs.term + '</td><td>' + Utils.formatCurrency(fs.totalFees) + '</td>';
      html += '<td>' + (fs.installmentAllowed ? '<span class="badge badge-success">متاح</span>' : '<span class="badge badge-default">غير متاح</span>') + '</td>';
      html += '<td class="actions"><button class="btn btn-outline btn-sm" onclick="Payments.showFeeModal(\'' + fs.id + '\')">تعديل</button><button class="btn btn-danger btn-sm" onclick="Payments.deleteFee(\'' + fs.id + '\')">حذف</button></td></tr>';
    });

    html += '</tbody></table></div></div></div>';
    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('الرسوم الدراسية');
  },

  async showFeeModal(feeId = null) {
    const fee = feeId ? await DB.get('fee_structures', feeId) : null;
    const classes = await DB.getAll('classes');

    App.openModal(`
      <div class="modal-header"><h3>${fee ? 'تعديل رسوم' : 'إضافة رسوم جديدة'}</h3><button class="modal-close" onclick="App.closeModal()">&times;</button></div>
      <div class="modal-body">
        <form onsubmit="return false;">
          ${fee ? '<input type="hidden" id="feeId" value="' + fee.id + '">' : ''}
          <div class="form-group"><label>الفصل</label><select id="feeClass">${classes.map(c => '<option value="'+c.id+'"'+(fee&&fee.classId===c.id?' selected':'')+'>'+c.name+'</option>').join('')}</select></div>
          <div class="form-row">
            <div class="form-group"><label>العام الدراسي</label><input type="text" id="feeYear" value="${fee ? fee.academicYear : '2025-2026'}" required></div>
            <div class="form-group"><label>الفصل الدراسي</label><select id="feeTerm"><option value="1"${fee&&fee.term===1?' selected':''}>الأول</option><option value="2"${fee&&fee.term===2?' selected':''}>الثاني</option></select></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>الرسوم الكلية (ريال)</label><input type="number" id="feeAmount" value="${fee ? fee.totalFees : ''}" min="0" required></div>
            <div class="form-group"><label>التقسيط</label><select id="feeInstallment"><option value="true"${fee&&fee.installmentAllowed?' selected':''}>متاح</option><option value="false"${fee&&!fee.installmentAllowed?' selected':''}>غير متاح</option></select></div>
          </div>
        </form>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" onclick="App.closeModal()">إلغاء</button>
        <button class="btn btn-primary" onclick="Payments.saveFee(${fee ? 'true' : 'false'})">${fee ? 'تحديث' : 'حفظ'}</button>
      </div>
    `);
  },

  async saveFee(isEdit = false) {
    const id = document.getElementById('feeId')?.value || Utils.generateId();
    const classId = document.getElementById('feeClass').value;
    const academicYear = document.getElementById('feeYear').value;
    const term = parseInt(document.getElementById('feeTerm').value);
    const totalFees = parseInt(document.getElementById('feeAmount').value);
    const installmentAllowed = document.getElementById('feeInstallment').value === 'true';

    if (!totalFees) { Utils.showToast('يرجى إدخال مبلغ الرسوم', 'error'); return; }

    const fee = { id, classId, totalFees, term, academicYear, installmentAllowed };
    if (isEdit) {
      const existing = await DB.get('fee_structures', id);
      await DB.put('fee_structures', { ...existing, ...fee });
    } else {
      await DB.add('fee_structures', fee);
    }

    App.closeModal();
    Utils.showToast(isEdit ? 'تم تحديث الرسوم' : 'تم إضافة الرسوم', 'success');
    this.renderFeeStructure();
  },

  async deleteFee(id) {
    if (!Utils.confirmDialog('هل أنت متأكد من حذف هيكل الرسوم هذا؟')) return;
    await DB.delete('fee_structures', id);
    Utils.showToast('تم حذف هيكل الرسوم', 'success');
    this.renderFeeStructure();
  },

  // ========== PAYMENT RECORDING ==========
  async renderPayments() {
    const session = Utils.getSession();
    const allStudents = await DB.getAll('students');
    const classes = await DB.getAll('classes');
    const feeStructures = await DB.getAll('fee_structures');
    const payments = await DB.getAll('payments');
    const parents = await DB.getAll('parents');
    const users = await DB.getAll('users');

    let viewStudents = allStudents;
    if (session.role === 'teacher') {
      const teacherClasses = classes.filter(c => c.teacherId === session.userId);
      const classIds = teacherClasses.map(c => c.id);
      viewStudents = allStudents.filter(s => classIds.includes(s.classId));
    }
    if (session.role === 'parent') {
      const parent = parents.find(p => p.userId === session.userId);
      viewStudents = parent ? allStudents.filter(s => parent.students.includes(s.id)) : [];
    }
    if (session.role === 'student') {
      const student = allStudents.find(s => s.userId === session.userId);
      viewStudents = student ? [student] : [];
    }

    let html = '<div class="card"><div class="card-header"><h3>المدفوعات والرسوم</h3>';
    if (session.role === 'admin') {
      html += '<button class="btn btn-primary" onclick="Payments.showPaymentModal()">تسجيل دفعة</button>';
    }
    html += '</div><div class="card-body"><div class="table-container"><table><thead><tr><th>الطالب</th><th>الفصل</th><th>الرسوم الكلية</th><th>المدفوع</th><th>المتبقي</th><th>نسبة السداد</th><th>الحالة</th>';
    if (session.role === 'admin') html += '<th>إجراءات</th>';
    html += '</tr></thead><tbody>';

    viewStudents.forEach(s => {
      const cls = classes.find(c => c.id === s.classId);
      const fee = feeStructures.find(f => f.classId === s.classId);
      const totalFees = fee ? fee.totalFees : 0;
      const studentPayments = payments.filter(p => p.studentId === s.id);
      const totalPaid = studentPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
      const remaining = totalFees - totalPaid;
      const paidPct = totalFees > 0 ? Math.round((totalPaid / totalFees) * 100) : 100;
      const statusBadge = remaining <= 0 ? '<span class="badge badge-success">مسدد</span>' : (remaining < totalFees * 0.5 ? '<span class="badge badge-warning">متبقي قليل</span>' : '<span class="badge badge-danger">غير مسدد</span>');

      html += '<tr><td>' + s.firstName + ' ' + s.lastName + '</td><td>' + (cls ? cls.name : '-') + '</td><td>' + Utils.formatCurrency(totalFees) + '</td>';
      html += '<td>' + Utils.formatCurrency(totalPaid) + '</td><td>' + Utils.formatCurrency(remaining) + '</td><td>' + paidPct + '%</td><td>' + statusBadge + '</td>';
      if (session.role === 'admin') {
        html += '<td class="actions"><button class="btn btn-outline btn-sm" onclick="Payments.showPaymentModal(\'' + s.id + '\')">تسجيل دفعة</button><button class="btn btn-outline btn-sm" onclick="Payments.viewPaymentHistory(\'' + s.id + '\')">السجل</button></td>';
      }
      html += '</tr>';
    });

    html += '</tbody></table></div></div></div>';
    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('المدفوعات والرسوم');
  },

  async showPaymentModal(studentId = null) {
    const allStudents = await DB.getAll('students');
    App.openModal(`
      <div class="modal-header"><h3>تسجيل دفعة جديدة</h3><button class="modal-close" onclick="App.closeModal()">&times;</button></div>
      <div class="modal-body">
        <form onsubmit="return false;">
          <div class="form-group"><label>الطالب</label><select id="payStudent">${allStudents.map(s => '<option value="'+s.id+'"'+(studentId===s.id?' selected':'')+'>'+s.firstName+' '+s.lastName+'</option>').join('')}</select></div>
          <div class="form-row">
            <div class="form-group"><label>المبلغ (ريال)</label><input type="number" id="payAmount" min="1" required></div>
            <div class="form-group"><label>طريقة الدفع</label><select id="payMethod"><option value="cash">نقدي</option><option value="transfer">تحويل بنكي</option><option value="check">شيك</option></select></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>تاريخ الدفع</label><input type="date" id="payDate" value="${Utils.todayISO()}"></div>
            <div class="form-group"><label>رقم الإيصال</label><input type="text" id="payReceipt" placeholder="اختياري"></div>
          </div>
          <div class="form-group"><label>ملاحظات</label><textarea id="payNotes"></textarea></div>
        </form>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" onclick="App.closeModal()">إلغاء</button>
        <button class="btn btn-primary" onclick="Payments.savePayment()">حفظ الدفعة</button>
      </div>
    `);
  },

  async savePayment() {
    const studentId = document.getElementById('payStudent').value;
    const amount = parseInt(document.getElementById('payAmount').value);
    const method = document.getElementById('payMethod').value;
    const paymentDate = document.getElementById('payDate').value;
    const receiptNo = document.getElementById('payReceipt').value;
    const notes = document.getElementById('payNotes').value;

    if (!amount || amount <= 0) { Utils.showToast('يرجى إدخال مبلغ صحيح', 'error'); return; }

    const payment = {
      id: Utils.generateId(),
      studentId, amount, paymentDate, method, receiptNo, notes
    };
    await DB.add('payments', payment);
    App.closeModal();
    Utils.showToast('تم تسجيل الدفعة بنجاح', 'success');
    this.renderPayments();

    // Send notification to parent
    const student = await DB.get('students', studentId);
    if (student && student.parentId) {
      const parent = await DB.get('parents', student.parentId);
      if (parent) {
        await Notifications.add(parent.userId, 'دفعة جديدة', 'تم تسجيل دفعة بمبلغ ' + Utils.formatCurrency(amount) + ' للطالب ' + student.firstName, 'success', 'payments');
      }
    }
  },

  async viewPaymentHistory(studentId) {
    const student = await DB.get('students', studentId);
    const payments = await DB.getByIndex('payments', 'studentId', studentId);
    if (!student) return;

    let html = '<div class="modal-header"><h3>سجل مدفوعات: ' + student.firstName + ' ' + student.lastName + '</h3><button class="modal-close" onclick="App.closeModal()">&times;</button></div>';
    html += '<div class="modal-body">';
    if (payments.length === 0) {
      html += '<p style="text-align:center;color:var(--text-light);">لا توجد مدفوعات مسجلة</p>';
    } else {
      html += '<div class="table-container"><table><thead><tr><th>التاريخ</th><th>المبلغ</th><th>الطريقة</th><th>رقم الإيصال</th><th>ملاحظات</th></tr></thead><tbody>';
      payments.sort((a, b) => new Date(b.paymentDate) - new Date(a.paymentDate)).forEach(p => {
        html += '<tr><td>' + p.paymentDate + '</td><td>' + Utils.formatCurrency(p.amount) + '</td><td>' + Utils.getPaymentMethodLabel(p.method) + '</td><td>' + (p.receiptNo || '-') + '</td><td>' + (p.notes || '-') + '</td></tr>';
      });
      html += '</tbody></table></div>';
      const total = payments.reduce((sum, p) => sum + p.amount, 0);
      html += '<p style="margin-top:12px;font-weight:700;">إجمالي المدفوع: ' + Utils.formatCurrency(total) + '</p>';
    }
    html += '</div><div class="modal-footer"><button class="btn btn-outline" onclick="App.closeModal()">إغلاق</button></div>';

    App.openModal(html);
  },

  // ========== FINANCIAL REPORTS (Admin) ==========
  async renderReports() {
    const session = Utils.getSession();
    if (session.role !== 'admin') { App.navigate('dashboard'); return; }

    const payments = await DB.getAll('payments');
    const feeStructures = await DB.getAll('fee_structures');
    const classes = await DB.getAll('classes');
    const students = await DB.getAll('students');

    const totalRevenue = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const totalExpected = feeStructures.reduce((sum, f) => sum + f.totalFees, 0);
    const collectionRate = totalExpected > 0 ? Math.round((totalRevenue / totalExpected) * 100) : 0;
    const totalStudents = students.length;

    let html = '<div class="stat-cards">';
    html += '<div class="stat-card"><div class="stat-icon blue">💰</div><div class="stat-info"><div class="stat-value">' + Utils.formatCurrency(totalRevenue) + '</div><div class="stat-label">إجمالي الإيرادات</div></div></div>';
    html += '<div class="stat-card"><div class="stat-icon green">📊</div><div class="stat-info"><div class="stat-value">' + collectionRate + '%</div><div class="stat-label">نسبة التحصيل</div></div></div>';
    html += '<div class="stat-card"><div class="stat-icon amber">📋</div><div class="stat-info"><div class="stat-value">' + Utils.formatCurrency(totalExpected) + '</div><div class="stat-label">إجمالي المستحقات</div></div></div>';
    html += '</div>';

    // Revenue by class
    html += '<div class="card" style="margin-bottom:16px;"><div class="card-header"><h4>الإيرادات حسب الفصل</h4></div><div class="card-body"><div class="table-container"><table><thead><tr><th>الفصل</th><th>عدد الطلاب</th><th>المستحق</th><th>المحصل</th><th>المتبقي</th><th>نسبة التحصيل</th></tr></thead><tbody>';
    classes.forEach(cls => {
      const classStudents = students.filter(s => s.classId === cls.id);
      const fee = feeStructures.find(f => f.classId === cls.id);
      const totalDue = fee ? fee.totalFees * classStudents.length : 0;
      const classPaymentTotal = payments.filter(p => classStudents.some(s => s.id === p.studentId)).reduce((sum, p) => sum + p.amount, 0);
      const remaining = totalDue - classPaymentTotal;
      const rate = totalDue > 0 ? Math.round((classPaymentTotal / totalDue) * 100) : 0;
      html += '<tr><td>' + cls.name + '</td><td>' + classStudents.length + '</td><td>' + Utils.formatCurrency(totalDue) + '</td><td>' + Utils.formatCurrency(classPaymentTotal) + '</td><td>' + Utils.formatCurrency(remaining) + '</td><td>' + rate + '%</td></tr>';
    });
    html += '</tbody></table></div></div></div>';

    // Payment method breakdown
    const methodCounts = { cash: 0, transfer: 0, check: 0 };
    const methodAmounts = { cash: 0, transfer: 0, check: 0 };
    payments.forEach(p => {
      methodCounts[p.method] = (methodCounts[p.method] || 0) + 1;
      methodAmounts[p.method] = (methodAmounts[p.method] || 0) + (p.amount || 0);
    });
    html += '<div class="card"><div class="card-header"><h4>طرق الدفع</h4></div><div class="card-body"><div class="table-container"><table><thead><tr><th>الطريقة</th><th>عدد العمليات</th><th>إجمالي المبلغ</th></tr></thead><tbody>';
    html += '<tr><td>نقدي</td><td>' + (methodCounts.cash || 0) + '</td><td>' + Utils.formatCurrency(methodAmounts.cash || 0) + '</td></tr>';
    html += '<tr><td>تحويل بنكي</td><td>' + (methodCounts.transfer || 0) + '</td><td>' + Utils.formatCurrency(methodAmounts.transfer || 0) + '</td></tr>';
    html += '<tr><td>شيك</td><td>' + (methodCounts.check || 0) + '</td><td>' + Utils.formatCurrency(methodAmounts.check || 0) + '</td></tr>';
    html += '</tbody></table></div></div></div>';

    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('التقارير المالية');
  }
};
