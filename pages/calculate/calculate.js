// pages/calculate/calculate.js
const app = getApp();
const { calculateCosts, getShuttlecockDetails, formatMoney, formatDate } = require('../../utils/calculator');

Page({
    data: {
        currentDate: '',
        notes: '',
        timeSlots: [],
        courtRates: [],
        shuttlecocks: [],
        participantCosts: [],
        totalAmount: '0.00',
        avgAmount: '0.00',
        totalParticipants: 0,
        slotDetails: []
    },

    onShow() {
        const app_ = app;
        const timeSlots = app_.globalData.timeSlots || [];
        const courtRates = app_.globalData.courtRates || [];
        const shuttlecocks = app_.globalData.shuttlecocks || [];
        const currentDate = app_.globalData.currentDate || '';

        this.setData({ timeSlots, courtRates, shuttlecocks, currentDate });
        this._recalculate(timeSlots, courtRates, shuttlecocks);
    },

    _recalculate(timeSlots, courtRates, shuttlecocks) {
        if (timeSlots.length === 0) return;

        const costs = calculateCosts(timeSlots, courtRates, shuttlecocks);
        const total = costs.reduce((s, p) => s + p.totalCost, 0);
        const participants = costs.filter(p => p.totalCost > 0).length;

        const enrichedCosts = costs.map(p => ({
            ...p,
            courtCostStr: formatMoney(p.courtCost),
            shuttlecockCostStr: formatMoney(p.shuttlecockCost),
            paidStr: formatMoney(p.paidCourtFee),
            actualAmountStr: formatMoney(Math.abs(p.actualAmount))
        }));

        // 时间段详情
        const slotDetails = timeSlots.map(slot => {
            const rate = courtRates.find(r => r.id === slot.selectedCourtRateId);
            if (!rate) return null;
            const courtCost = rate.hourlyRate * slot.courtCount;
            const scDetails = getShuttlecockDetails(slot, shuttlecocks);
            const scCost = scDetails.reduce((s, d) => s + d.price * d.count, 0);
            const shuttlecockSummary = scDetails.map(d => `${d.name}×${d.count}`).join('，');
            return {
                id: slot.id,
                startHour: slot.startHour,
                endHour: slot.endHour,
                duration: slot.endHour - slot.startHour,
                courtRateName: rate.name,
                courtCount: slot.courtCount,
                courtCostStr: formatMoney(courtCost),
                totalCostStr: formatMoney(courtCost + scCost),
                shuttlecockSummary
            };
        }).filter(Boolean);

        this.setData({
            participantCosts: enrichedCosts,
            totalAmount: formatMoney(total),
            avgAmount: participants > 0 ? formatMoney(total / participants) : '0.00',
            totalParticipants: participants,
            slotDetails
        });
    },

    onDateChange(e) {
        app.globalData.currentDate = e.detail.value;
        this.setData({ currentDate: e.detail.value });
    },

    onNotesInput(e) {
        app.globalData.currentNotes = e.detail.value;
        this.setData({ notes: e.detail.value });
    },

    saveRecord() {
        const { timeSlots, courtRates, shuttlecocks, currentDate, notes } = this.data;
        if (timeSlots.length === 0) {
            wx.showToast({ title: '请先添加时间段', icon: 'none' }); return;
        }

        const participantCosts = calculateCosts(timeSlots, courtRates, shuttlecocks);
        const totalAmount = participantCosts.reduce((s, p) => s + p.totalCost, 0);

        const record = {
            id: Date.now().toString(),
            date: currentDate,
            timeSlots: [...timeSlots],
            participantCosts,
            totalAmount,
            notes
        };

        const records = [record, ...(app.globalData.gameRecords || [])];
        app.saveData('gameRecords', records);
        app.clearCurrentSession();

        wx.showModal({
            title: '保存成功 🎉',
            content: '记录已保存到历史记录，当前时间段数据已清空',
            showCancel: false,
            confirmText: '好的',
            success: () => {
                wx.switchTab({ url: '/pages/history/history' });
            }
        });
    },

    // 分享当前费用结果给其他人
    onShareAppMessage() {
        const { participantCosts, totalAmount, currentDate, notes } = this.data;

        // 没有计算结果时不分享，给个提示
        if (participantCosts.length === 0) {
            wx.showToast({ title: '请先添加时间段并完成计算', icon: 'none' });
            // 必须返回一个带 path 的对象，否则微信会用当前页路径分享
            return {
                title: '羽毛球AA计算器',
                path: '/pages/setup/setup'
            };
        }

        // 压缩成带有所有详情的第二版数据格式
        const compact = {
            v: 2, // 标记版本号
            d: currentDate,
            n: notes || '',
            t: totalAmount,
            // 个人费用: [name, courtCost, scCost, paid, actual]
            c: participantCosts.map(p => [
                p.name,
                formatMoney(p.courtCost),
                formatMoney(p.shuttlecockCost),
                formatMoney(p.paidCourtFee),
                formatMoney(p.actualAmount)
            ]),
            // 时间段: [start, end, duration, courtCount, rateName, totalCost, scSummary]
            s: (this.data.slotDetails || []).map(slot => [
                slot.startHour,
                slot.endHour,
                slot.duration,
                slot.courtCount,
                slot.courtRateName,
                slot.totalCostStr,
                slot.shuttlecockSummary || ''
            ])
        };

        const encoded = encodeURIComponent(JSON.stringify(compact));
        return {
            title: `🏸 羽毛球AA费用 | ${formatDate(currentDate)} | 共 ¥${compact.t}`,
            path: `/pages/share-view/share-view?d=${encoded}`
        };
    },

    onShareTimeline() {
        const shareObj = this.onShareAppMessage();
        if (shareObj.path === '/pages/setup/setup') {
            return { title: '羽毛球AA计算器' };
        }
        return {
            title: shareObj.title,
            query: shareObj.path.split('?')[1]
        };
    }
});
