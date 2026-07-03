/* ============================
   مدرسة المنار - Notification System
   ============================ */

const Notifications = {

  // Add a notification
  async add(userId, title, message, type = 'info', link = '') {
    const notif = {
      id: Utils.generateId(),
      userId,
      title,
      message,
      type,
      isRead: false,
      createdAt: new Date().toISOString(),
      link
    };
    await DB.add('notifications', notif);
    this.updateBadge();
    return notif;
  },

  // Get notifications for current user
  async getForUser(userId) {
    const all = await DB.getByIndex('notifications', 'userId', userId);
    return all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },

  // Get unread count
  async getUnreadCount(userId) {
    const all = await DB.getByIndex('notifications', 'userId', userId);
    return all.filter(n => !n.isRead).length;
  },

  // Mark as read
  async markAsRead(notifId) {
    const notif = await DB.get('notifications', notifId);
    if (notif) {
      notif.isRead = true;
      await DB.put('notifications', notif);
    }
    this.updateBadge();
  },

  // Mark all as read
  async markAllAsRead(userId) {
    const all = await DB.getByIndex('notifications', 'userId', userId);
    for (const n of all) {
      if (!n.isRead) {
        n.isRead = true;
        await DB.put('notifications', n);
      }
    }
    this.updateBadge();
  },

  // Delete notification
  async delete(notifId) {
    await DB.delete('notifications', notifId);
    this.updateBadge();
  },

  // Update notification badge
  async updateBadge() {
    const session = Utils.getSession();
    if (!session) return;
    const badge = document.getElementById('notifBadge');
    if (!badge) return;
    const count = await this.getUnreadCount(session.userId);
    if (count > 0) {
      badge.textContent = count > 99 ? '99+' : count;
      badge.style.display = 'inline-flex';
    } else {
      badge.style.display = 'none';
    }
  },

  // Show toast for a notification
  showToast(notif) {
    const typeMap = { success: 'success', warning: 'warning', error: 'error', info: 'info' };
    Utils.showToast(notif.title + ': ' + notif.message, typeMap[notif.type] || 'info');
  },

  // Render notification center page
  async renderPage() {
    const session = Utils.getSession();
    if (!session) return;
    const notifications = await this.getForUser(session.userId);

    let html = '<div class="card"><div class="card-header">';
    html += '<h3>مركز الإشعارات</h3>';
    html += '<div class="btn-group">';
    html += '<button class="btn btn-outline btn-sm" onclick="Notifications.markAllAsRead(\'' + session.userId + '\'); Notifications.renderPage();">تعليم الكل كمقروء</button>';
    html += '</div></div><div class="card-body" style="padding:0;">';

    if (notifications.length === 0) {
      html += '<div class="empty-state"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="1.5"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg><h3>لا توجد إشعارات</h3><p>لم تصلك أي إشعارات حتى الآن</p></div>';
    } else {
      html += '<div class="notif-list">';
      notifications.forEach(n => {
        const timeStr = Utils.formatDate(n.createdAt, { hour: '2-digit', minute: '2-digit' });
        const iconColors = { success: 'green', warning: 'amber', error: 'red', info: 'blue' };
        const iconColor = iconColors[n.type] || 'blue';
        const clickAction = n.link ? 'App.navigate(\'' + n.link + '\')' : '';
        html += '<div class="notif-item ' + (n.isRead ? '' : 'unread') + '" onclick="Notifications.markAsRead(\'' + n.id + '\');' + clickAction + '" style="position:relative;">';
        html += '<div class="notif-icon ' + iconColor + '">' + (n.type === 'error' ? '!' : n.type === 'warning' ? '⚠' : 'i') + '</div>';
        html += '<div class="notif-content"><div class="notif-title">' + Utils.escapeHTML(n.title) + '</div>';
        html += '<div class="notif-body">' + Utils.escapeHTML(n.message) + '</div>';
        html += '<div class="notif-time">' + timeStr + '</div></div>';
        html += '<button class="btn-icon" style="position:absolute;left:8px;top:12px;" onclick="event.stopPropagation(); Notifications.delete(\'' + n.id + '\'); Notifications.renderPage();"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>';
        html += '</div>';
      });
      html += '</div>';
    }
    html += '</div></div>';

    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('الإشعارات');
  },

  // Start polling for new notifications
  startPolling() {
    setInterval(() => {
      if (Utils.getSession()) {
        this.updateBadge();
      }
    }, 30000);
  }
};
