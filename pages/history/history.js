// pages/history/history.js
const app = getApp();
const { formatMoney, formatDate } = require('../../utils/calculator');

Page({
    data: {
        gameRecords: []
    },

    onShow() {
        const records = app.globalData.gameRecords || [];
        const enriched = records.map(record => ({
            ...record,
            dateDisplay: formatDate(record.date),
            totalAmountStr: formatMoney(record.totalAmount),
            participantCosts: record.participantCosts.map(p => ({
                ...p,
                actualAmountStr: formatMoney(Math.abs(p.actualAmount))
            }))
        }));
        this.setData({ gameRecords: enriched });
    },

    goToDetail(e) {
        const id = e.currentTarget.dataset.id;
        wx.navigateTo({ url: `/pages/history-detail/history-detail?id=${id}` });
    },

    onShareAppMessage() { return { title: '羽毛球AA计算器', path: '/pages/setup/setup' }; },
    onShareTimeline() { return { title: '羽毛球AA计算器' }; }
});
