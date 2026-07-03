/* ============================
   مدرسة المنار - Utility Functions
   ============================ */

const Utils = {

  // Generate unique ID
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  },

  // Format date to Arabic locale
  formatDate(dateStr, options = {}) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const defaults = { year: 'numeric', month: 'short', day: 'numeric' };
    try {
      return date.toLocaleDateString('ar-SA', { ...defaults, ...options });
    } catch(e) {
      return dateStr;
    }
  },

  // Format date to ISO string (YYYY-MM-DD)
  toISODate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toISOString().split('T')[0];
  },

  // Get today's date as ISO string
  todayISO() {
    return new Date().toISOString().split('T')[0];
  },

  // Format currency in SAR
  formatCurrency(amount) {
    return new Intl.NumberFormat('ar-SA', { style: 'currency', currency: 'SAR' }).format(amount || 0);
  },

  // Format number
  formatNumber(num, decimals = 0) {
    return new Intl.NumberFormat('ar-SA', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(num || 0);
  },

  // Format percentage
  formatPercent(value, decimals = 1) {
    return Number(value || 0).toFixed(decimals) + '%';
  },

  // Get Arabic day name
  getDayName(dayIndex) {
    const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    return days[dayIndex] || '';
  },

  // Get Arabic day short name
  getDayShort(dayIndex) {
    const days = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
    return days[dayIndex] || '';
  },

  // Get Arabic month name
  getMonthName(monthIndex) {
    const months = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
    return months[monthIndex] || '';
  },

  // Get role label in Arabic
  getRoleLabel(role) {
    const labels = { admin: 'مدير', teacher: 'مدرس', supervisor: 'مشرف', student: 'طالب', parent: 'ولي أمر' };
    return labels[role] || role;
  },

  // Get attendance status label
  getAttendanceLabel(status) {
    const labels = { present: 'حاضر', absent: 'غائب', late: 'متأخر', excused: 'مستأذن' };
    return labels[status] || status;
  },

  // Get grade type label
  getGradeTypeLabel(type) {
    const labels = { exam: 'اختبارات', homework: 'واجبات', participation: 'مشاركة', final: 'نهائي' };
    return labels[type] || type;
  },

  // Get payment method label
  getPaymentMethodLabel(method) {
    const labels = { cash: 'نقدي', transfer: 'تحويل بنكي', check: 'شيك' };
    return labels[method] || method;
  },

  // Calculate GPA on 4.0 scale from percentage
  calcGPA(percentage) {
    if (percentage >= 95) return 4.0;
    if (percentage >= 90) return 3.7;
    if (percentage >= 85) return 3.3;
    if (percentage >= 80) return 3.0;
    if (percentage >= 75) return 2.7;
    if (percentage >= 70) return 2.3;
    if (percentage >= 65) return 2.0;
    if (percentage >= 60) return 1.7;
    if (percentage >= 55) return 1.3;
    if (percentage >= 50) return 1.0;
    return 0;
  },

  // Get grade letter from percentage
  getGradeLetter(percentage) {
    if (percentage >= 95) return 'A+';
    if (percentage >= 90) return 'A';
    if (percentage >= 85) return 'B+';
    if (percentage >= 80) return 'B';
    if (percentage >= 75) return 'C+';
    if (percentage >= 70) return 'C';
    if (percentage >= 65) return 'D+';
    if (percentage >= 60) return 'D';
    return 'F';
  },

  // Get color class for status/percentage
  getScoreColor(percentage) {
    if (percentage >= 80) return 'success';
    if (percentage >= 60) return 'warning';
    return 'danger';
  },

  // CSV Export helper
  exportCSV(data, filename) {
    if (!data || !data.length) return;
    const headers = Object.keys(data[0]);
    let csv = '\uFEFF'; // BOM for Arabic
    csv += headers.join(',') + '\n';
    data.forEach(row => {
      const values = headers.map(h => {
        let val = row[h] != null ? String(row[h]) : '';
        if (val.includes(',') || val.includes('"') || val.includes('\n')) {
          val = '"' + val.replace(/"/g, '""') + '"';
        }
        return val;
      });
      csv += values.join(',') + '\n';
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename + '.csv';
    link.click();
    URL.revokeObjectURL(url);
  },

  // Debounce helper
  debounce(fn, delay = 300) {
    let timer;
    return function(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  },

  // Safe HTML escape
  escapeHTML(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  // Show toast notification
  showToast(message, type = 'info', duration = 4000) {
    const container = document.getElementById('toastContainer');
    const icons = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
    const toast = document.createElement('div');
    toast.className = 'toast toast-' + type;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span class="toast-message">${message}</span>
      <button class="toast-close" onclick="this.parentElement.remove()">×</button>
    `;
    container.appendChild(toast);
    setTimeout(() => { if (toast.parentElement) toast.remove(); }, duration);
  },

  // Confirmation dialog
  confirmDialog(message) {
    return window.confirm(message);
  },

  // Get element by ID shorthand
  $(id) { return document.getElementById(id); },

  // Create element with attributes and children
  createEl(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (let key in attrs) {
      if (key === 'className') el.className = attrs[key];
      else if (key === 'innerHTML') el.innerHTML = attrs[key];
      else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), attrs[key]);
      else el.setAttribute(key, attrs[key]);
    }
    children.forEach(child => {
      if (typeof child === 'string') el.appendChild(document.createTextNode(child));
      else if (child instanceof Node) el.appendChild(child);
    });
    return el;
  },

  // Arabic number formatting
  toArabicNum(num) {
    const arabicNums = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
    return String(num).replace(/\d/g, d => arabicNums[d]);
  }
};

// Export for module usage pattern
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Utils;
}
