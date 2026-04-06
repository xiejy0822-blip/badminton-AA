// app.js - 全局状态管理
App({
  globalData: {
    courtRates: [],
    shuttlecocks: [],
    players: [],
    timeSlots: [],
    gameRecords: [],
    currentDate: '',
    currentNotes: ''
  },

  onLaunch() {
    // 从本地存储加载持久化数据
    this.globalData.courtRates = wx.getStorageSync('courtRates') || [];
    this.globalData.shuttlecocks = wx.getStorageSync('shuttlecocks') || [];
    this.globalData.players = wx.getStorageSync('players') || [];
    this.globalData.timeSlots = wx.getStorageSync('timeSlots') || [];
    this.globalData.gameRecords = wx.getStorageSync('gameRecords') || [];

    // 初始化当前日期
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    this.globalData.currentDate = `${y}-${m}-${d}`;
  },

  /**
   * 保存单项数据到 globalData 和 Storage
   * @param {string} key
   * @param {any} data
   */
  saveData(key, data) {
    this.globalData[key] = data;
    wx.setStorageSync(key, data);
  },

  /**
   * 清空当前时间段（保存记录后调用）
   */
  clearCurrentSession() {
    this.saveData('timeSlots', []);
    this.globalData.currentNotes = '';

    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    this.globalData.currentDate = `${y}-${m}-${d}`;
  }
});
