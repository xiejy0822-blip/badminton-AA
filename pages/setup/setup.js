// pages/setup/setup.js
const app = getApp();

Page({
    data: {
        courtRates: [],
        shuttlecocks: [],
        players: [],

        // 参与人员弹窗
        showPlayerModal: false,
        playerForm: { name: '' },

        // 场地弹窗
        showCourtModal: false,
        editingCourtId: null,
        courtForm: { name: '', hourlyRate: '' },

        // 羽毛球弹窗
        showScModal: false,
        editingScId: null,
        scForm: { brand: '', model: '', price: '' }
    },

    onShow() {
        // 每次进入页面时刷新数据
        this.setData({
            courtRates: app.globalData.courtRates || [],
            shuttlecocks: app.globalData.shuttlecocks || [],
            players: app.globalData.players || []
        });
    },

    // ========== 参与人员 ==========
    showAddPlayerModal() {
        this.setData({ showPlayerModal: true, playerForm: { name: '' } });
    },
    cancelPlayerModal() {
        this.setData({ showPlayerModal: false });
    },
    onPlayerNameInput(e) {
        this.setData({ 'playerForm.name': e.detail.value });
    },
    savePlayer() {
        const raw = this.data.playerForm.name;
        // 支持英文逗号和中文逗号分隔
        const names = raw.split(/[,，]/).map(n => n.trim()).filter(Boolean);
        if (names.length === 0) { wx.showToast({ title: '请填写姓名', icon: 'none' }); return; }

        const existing = this.data.players.map(p => p.name);
        const toAdd = names.filter(n => !existing.includes(n));
        const duplicates = names.filter(n => existing.includes(n));

        if (toAdd.length === 0) {
            wx.showToast({ title: '所有人员已存在', icon: 'none' }); return;
        }

        const newList = [
            ...this.data.players,
            ...toAdd.map(name => ({ id: Date.now().toString() + Math.random(), name }))
        ];
        app.saveData('players', newList);
        this.setData({ players: newList, showPlayerModal: false });

        const hint = duplicates.length > 0
            ? `添加 ${toAdd.length} 人，${duplicates.join('、')}已存在跳过`
            : `成功添加 ${toAdd.length} 人`;
        wx.showToast({ title: hint, icon: 'success', duration: 2000 });
    },
    deletePlayer(e) {
        const id = e.currentTarget.dataset.id;
        wx.showModal({
            title: '确认删除', content: '确定要删除这个人员吗？', confirmColor: '#ef4444',
            success: res => {
                if (!res.confirm) return;
                const newList = this.data.players.filter(p => p.id !== id);
                app.saveData('players', newList);
                this.setData({ players: newList });
            }
        });
    },

    // ========== 场地费用 ==========
    showAddCourtModal() {
        this.setData({
            showCourtModal: true,
            editingCourtId: null,
            courtForm: { name: '', hourlyRate: '' }
        });
    },

    editCourtRate(e) {
        const id = e.currentTarget.dataset.id;
        const rate = this.data.courtRates.find(r => r.id === id);
        if (!rate) return;
        this.setData({
            showCourtModal: true,
            editingCourtId: id,
            courtForm: { name: rate.name, hourlyRate: String(rate.hourlyRate) }
        });
    },

    deleteCourtRate(e) {
        const id = e.currentTarget.dataset.id;
        wx.showModal({
            title: '确认删除',
            content: '确定要删除这个场地费用设置吗？',
            confirmColor: '#ef4444',
            success: res => {
                if (res.confirm) {
                    const newRates = this.data.courtRates.filter(r => r.id !== id);
                    app.saveData('courtRates', newRates);
                    this.setData({ courtRates: newRates });
                }
            }
        });
    },

    onCourtNameInput(e) { this.setData({ 'courtForm.name': e.detail.value }); },
    onCourtRateInput(e) { this.setData({ 'courtForm.hourlyRate': e.detail.value }); },

    saveCourtRate() {
        const { name, hourlyRate } = this.data.courtForm;
        if (!name.trim() || !hourlyRate) {
            wx.showToast({ title: '请填写完整信息', icon: 'none' });
            return;
        }
        const rate = parseFloat(hourlyRate);
        if (isNaN(rate) || rate <= 0) {
            wx.showToast({ title: '费用格式不正确', icon: 'none' });
            return;
        }

        let newRates = [...this.data.courtRates];
        if (this.data.editingCourtId) {
            newRates = newRates.map(r =>
                r.id === this.data.editingCourtId
                    ? { ...r, name: name.trim(), hourlyRate: rate }
                    : r
            );
        } else {
            newRates.push({ id: Date.now().toString(), name: name.trim(), hourlyRate: rate });
        }

        app.saveData('courtRates', newRates);
        this.setData({ courtRates: newRates, showCourtModal: false });
        wx.showToast({ title: '保存成功', icon: 'success' });
    },

    cancelCourtModal() {
        this.setData({ showCourtModal: false });
    },

    // ========== 羽毛球型号 ==========
    showAddScModal() {
        this.setData({
            showScModal: true,
            editingScId: null,
            scForm: { brand: '', model: '', price: '' }
        });
    },

    editShuttlecock(e) {
        const id = e.currentTarget.dataset.id;
        const sc = this.data.shuttlecocks.find(s => s.id === id);
        if (!sc) return;
        this.setData({
            showScModal: true,
            editingScId: id,
            scForm: { brand: sc.brand, model: sc.model, price: String(sc.price) }
        });
    },

    deleteShuttlecock(e) {
        const id = e.currentTarget.dataset.id;
        wx.showModal({
            title: '确认删除',
            content: '确定要删除这个羽毛球型号吗？',
            confirmColor: '#ef4444',
            success: res => {
                if (res.confirm) {
                    const newList = this.data.shuttlecocks.filter(s => s.id !== id);
                    app.saveData('shuttlecocks', newList);
                    this.setData({ shuttlecocks: newList });
                }
            }
        });
    },

    onScBrandInput(e) { this.setData({ 'scForm.brand': e.detail.value }); },
    onScModelInput(e) { this.setData({ 'scForm.model': e.detail.value }); },
    onScPriceInput(e) { this.setData({ 'scForm.price': e.detail.value }); },

    saveShuttlecock() {
        const { brand, model, price } = this.data.scForm;
        if (!brand.trim() || !model.trim() || !price) {
            wx.showToast({ title: '请填写完整信息', icon: 'none' });
            return;
        }
        const p = parseFloat(price);
        if (isNaN(p) || p <= 0) {
            wx.showToast({ title: '价格格式不正确', icon: 'none' });
            return;
        }

        let newList = [...this.data.shuttlecocks];
        if (this.data.editingScId) {
            newList = newList.map(s =>
                s.id === this.data.editingScId
                    ? { ...s, brand: brand.trim(), model: model.trim(), price: p }
                    : s
            );
        } else {
            newList.push({ id: Date.now().toString(), brand: brand.trim(), model: model.trim(), price: p });
        }

        app.saveData('shuttlecocks', newList);
        this.setData({ shuttlecocks: newList, showScModal: false });
        wx.showToast({ title: '保存成功', icon: 'success' });
    },

    cancelScModal() {
        this.setData({ showScModal: false });
    },

    // 允许右上角分享给好友
    onShareAppMessage() {
        return {
            title: '羽毛球AA计算器',
            path: '/pages/setup/setup'
        };
    },

    // 允许分享到朋友圈
    onShareTimeline() {
        return {
            title: '羽毛球AA计算器'
        };
    }
});
