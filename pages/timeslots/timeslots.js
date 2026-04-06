// pages/timeslots/timeslots.js
const app = getApp();

const HOURS = Array.from({ length: 24 }, (_, i) => `${i}:00`);

Page({
    data: {
        courtRates: [],
        shuttlecocks: [],
        timeSlots: [],
        allPlayers: [],   // 全部可选人员（带 selected 标记）
        hourOptions: HOURS,
        courtRateNames: [],
        shuttlecockNames: [],

        showForm: false,
        editingId: null,
        form: {
            startHourIdx: 8,
            endHourIdx: 10,
            courtCount: '2',
            courtRateIdx: 0,
            selectedCourtRateId: '',
            participantList: [],
            shuttlecockConsumptions: [],
            totalCourtFee: '0.00'
        }
    },

    onShow() {
        const courtRates = app.globalData.courtRates || [];
        const shuttlecocks = app.globalData.shuttlecocks || [];
        const timeSlots = app.globalData.timeSlots || [];
        const players = app.globalData.players || [];

        this.setData({
            courtRates,
            shuttlecocks,
            courtRateNames: courtRates.map(r => `${r.name} (¥${r.hourlyRate}/片)`),
            shuttlecockNames: shuttlecocks.map(s => `${s.brand} ${s.model} ¥${s.price}`),
            allPlayers: players.map(p => ({ ...p, selected: false })),
            timeSlots: timeSlots.map(slot => this._enrichSlot(slot, courtRates, shuttlecocks))
        });
    },

    // 给时间段添加显示用字段
    _enrichSlot(slot, courtRates, shuttlecocks) {
        const rate = courtRates.find(r => r.id === slot.selectedCourtRateId);
        const courtRateName = rate ? rate.name : '未知场地';

        // 羽毛球汇总
        let shuttlecockSummary = '';
        if (slot.shuttlecockConsumptions && slot.shuttlecockConsumptions.length > 0) {
            shuttlecockSummary = slot.shuttlecockConsumptions.map(c => {
                const sc = shuttlecocks.find(s => s.id === c.shuttlecockId);
                return sc ? `${sc.brand} ${sc.model}×${c.count}` : '';
            }).filter(Boolean).join('，');
        }

        // 参与者标签
        const participantTags = slot.participants.map(name => {
            // 存储值是 0~1，转回 0~100 才能正确显示
            const ratioRaw = slot.participantRatios && slot.participantRatios[name] !== undefined
                ? slot.participantRatios[name] : 1;
            const ratio = Math.round(ratioRaw * 100); // 转为 0~100
            const paid = slot.courtPayers && slot.courtPayers[name] || 0;
            let tagClass = 'tag-green';
            if (ratio === 0) tagClass = 'tag-gray';
            else if (ratio < 100) tagClass = 'tag-yellow';
            if (paid > 0) tagClass = 'tag-blue';
            return {
                name,
                tagClass,
                ratioText: ratio !== 100 ? `${ratio}%` : '',
                paidText: paid > 0 ? `💰¥${paid}` : ''
            };
        });

        return { ...slot, courtRateName, shuttlecockSummary, participantTags };
    },

    showAddForm() {
        if (this.data.courtRates.length === 0) {
            wx.showToast({ title: '请先添加场地费用', icon: 'none' });
            return;
        }
        const selectedCourtRateId = this.data.courtRates[0] ? this.data.courtRates[0].id : '';
        const courtCount = 2;
        const rate = this.data.courtRates[0];
        const totalCourtFee = rate ? (rate.hourlyRate * courtCount).toFixed(2) : '0.00';
        // 清空所有人员的选中状态
        const allPlayers = this.data.allPlayers.map(p => ({ ...p, selected: false }));
        this.setData({
            showForm: true,
            editingId: null,
            allPlayers,
            form: {
                startHourIdx: 8, endHourIdx: 10,
                courtCount: '2', courtRateIdx: 0,
                selectedCourtRateId,
                participantList: [],
                shuttlecockConsumptions: [], totalCourtFee
            }
        });
    },

    editSlot(e) {
        const id = e.currentTarget.dataset.id;
        const slot = app.globalData.timeSlots.find(s => s.id === id);
        if (!slot) return;

        const courtRates = this.data.courtRates;
        const courtRateIdx = courtRates.findIndex(r => r.id === slot.selectedCourtRateId);
        const cIdx = courtRateIdx >= 0 ? courtRateIdx : 0;

        // 根据已存人员恢复 chip 选择状态
        const allPlayers = this.data.allPlayers.map(p => ({
            ...p,
            selected: slot.participants.includes(p.name)
        }));

        // Rebuild shuttlecockConsumptions with idx
        const shuttlecockConsumptions = (slot.shuttlecockConsumptions || []).map(c => {
            const scIdx = this.data.shuttlecocks.findIndex(s => s.id === c.shuttlecockId);
            return { scIdx: scIdx >= 0 ? scIdx : 0, shuttlecockId: c.shuttlecockId, count: c.count };
        });

        const participantList = slot.participants.map(name => ({
            name,
            // 存储值是 0~1，读取时 ×100 转回 slider 所需的 0~100
            ratio: slot.participantRatios && slot.participantRatios[name] !== undefined
                ? Math.round(slot.participantRatios[name] * 100) : 100,
            paid: slot.courtPayers && slot.courtPayers[name] || ''
        }));

        const rate = courtRates[cIdx];
        const totalCourtFee = rate ? (rate.hourlyRate * (parseInt(slot.courtCount) || 1)).toFixed(2) : '0.00';

        this.setData({
            showForm: true,
            editingId: id,
            allPlayers,
            form: {
                startHourIdx: slot.startHour,
                endHourIdx: slot.endHour,
                courtCount: String(slot.courtCount),
                courtRateIdx: cIdx,
                selectedCourtRateId: slot.selectedCourtRateId,
                participantList,
                shuttlecockConsumptions,
                totalCourtFee
            }
        });
    },

    deleteSlot(e) {
        const id = e.currentTarget.dataset.id;
        wx.showModal({
            title: '确认删除', content: '确定要删除这个时间段吗？', confirmColor: '#ef4444',
            success: res => {
                if (!res.confirm) return;
                const raw = app.globalData.timeSlots.filter(s => s.id !== id);
                app.saveData('timeSlots', raw);
                const { courtRates, shuttlecocks } = this.data;
                this.setData({ timeSlots: raw.map(s => this._enrichSlot(s, courtRates, shuttlecocks)) });
            }
        });
    },

    cancelForm() { this.setData({ showForm: false }); },

    // ===== 表单字段变更 =====
    onStartHourChange(e) { this.setData({ 'form.startHourIdx': parseInt(e.detail.value) }); },
    onEndHourChange(e) { this.setData({ 'form.endHourIdx': parseInt(e.detail.value) }); },
    onCourtCountInput(e) {
        const v = e.detail.value;
        this.setData({ 'form.courtCount': v });
        this._updateCourtFee(null, v);
    },
    onCourtRateChange(e) {
        const idx = parseInt(e.detail.value);
        const id = this.data.courtRates[idx] ? this.data.courtRates[idx].id : '';
        this.setData({ 'form.courtRateIdx': idx, 'form.selectedCourtRateId': id });
        this._updateCourtFee(idx, null);
    },

    _updateCourtFee(rateIdx, count) {
        const idx = rateIdx !== null ? rateIdx : this.data.form.courtRateIdx;
        const cnt = count !== null ? count : this.data.form.courtCount;
        const rate = this.data.courtRates[idx];
        if (rate && cnt) {
            this.setData({ 'form.totalCourtFee': (rate.hourlyRate * parseInt(cnt)).toFixed(2) });
        }
    },

    // 切换人员选中状态
    togglePlayer(e) {
        const id = e.currentTarget.dataset.id;
        const allPlayers = this.data.allPlayers.map(p =>
            p.id === id ? { ...p, selected: !p.selected } : p
        );
        // 同步更新 participantList
        const selected = allPlayers.filter(p => p.selected);
        const oldList = this.data.form.participantList;
        const participantList = selected.map(p => {
            const existing = oldList.find(op => op.name === p.name);
            return existing || { name: p.name, ratio: 100, paid: '' };
        });
        this.setData({ allPlayers, 'form.participantList': participantList });
    },

    onRatioChange(e) {
        const name = e.currentTarget.dataset.name;
        const value = e.detail.value;
        const list = this.data.form.participantList.map(p =>
            p.name === name ? { ...p, ratio: value } : p
        );
        this.setData({ 'form.participantList': list });
    },

    onPaidInput(e) {
        const name = e.currentTarget.dataset.name;
        const value = e.detail.value;
        const list = this.data.form.participantList.map(p =>
            p.name === name ? { ...p, paid: value } : p
        );
        this.setData({ 'form.participantList': list });
    },

    // 羽毛球消耗行
    addShuttlecockRow() {
        if (this.data.shuttlecocks.length === 0) {
            wx.showToast({ title: '请先添加羽毛球型号', icon: 'none' });
            return;
        }
        const row = { scIdx: 0, shuttlecockId: this.data.shuttlecocks[0].id, count: 1 };
        const sc = [...this.data.form.shuttlecockConsumptions, row];
        this.setData({ 'form.shuttlecockConsumptions': sc });
    },
    removeShuttlecockRow(e) {
        const idx = e.currentTarget.dataset.index;
        const sc = this.data.form.shuttlecockConsumptions.filter((_, i) => i !== idx);
        this.setData({ 'form.shuttlecockConsumptions': sc });
    },
    onScTypeChange(e) {
        const rowIdx = e.currentTarget.dataset.index;
        const scIdx = parseInt(e.detail.value);
        const shuttlecockId = this.data.shuttlecocks[scIdx] ? this.data.shuttlecocks[scIdx].id : '';
        const sc = this.data.form.shuttlecockConsumptions.map((row, i) =>
            i === rowIdx ? { ...row, scIdx, shuttlecockId } : row
        );
        this.setData({ 'form.shuttlecockConsumptions': sc });
    },
    onScCountInput(e) {
        const rowIdx = e.currentTarget.dataset.index;
        const count = parseInt(e.detail.value) || 0;
        const sc = this.data.form.shuttlecockConsumptions.map((row, i) =>
            i === rowIdx ? { ...row, count } : row
        );
        this.setData({ 'form.shuttlecockConsumptions': sc });
    },

    saveSlot() {
        const form = this.data.form;
        const startHour = form.startHourIdx;
        const endHour = form.endHourIdx;

        if (endHour <= startHour) {
            wx.showToast({ title: '结束时间必须晚于开始时间', icon: 'none' }); return;
        }
        if (!form.courtCount || parseInt(form.courtCount) < 1) {
            wx.showToast({ title: '请填写场地数量', icon: 'none' }); return;
        }
        if (!form.selectedCourtRateId) {
            wx.showToast({ title: '请选择场地', icon: 'none' }); return;
        }
        if (form.participantList.length === 0) {
            wx.showToast({ title: '请填写参与人员', icon: 'none' }); return;
        }

        const participantRatios = {};
        const courtPayers = {};
        form.participantList.forEach(p => {
            participantRatios[p.name] = p.ratio / 100; // 存储为0~1
            const paid = parseFloat(p.paid) || 0;
            if (paid > 0) courtPayers[p.name] = paid;
        });

        const slot = {
            id: this.data.editingId || Date.now().toString(),
            startHour,
            endHour,
            courtCount: parseInt(form.courtCount),
            selectedCourtRateId: form.selectedCourtRateId,
            participants: form.participantList.map(p => p.name),
            participantRatios,
            courtPayers,
            shuttlecockConsumptions: form.shuttlecockConsumptions
                .filter(c => c.count > 0)
                .map(c => ({ shuttlecockId: c.shuttlecockId, count: c.count }))
        };

        let rawSlots = [...(app.globalData.timeSlots || [])];
        if (this.data.editingId) {
            rawSlots = rawSlots.map(s => s.id === this.data.editingId ? slot : s);
        } else {
            rawSlots.push(slot);
        }

        app.saveData('timeSlots', rawSlots);
        const { courtRates, shuttlecocks } = this.data;
        this.setData({
            showForm: false,
            timeSlots: rawSlots.map(s => this._enrichSlot(s, courtRates, shuttlecocks))
        });
        wx.showToast({ title: this.data.editingId ? '更新成功' : '添加成功', icon: 'success' });
    },

    onShareAppMessage() { return { title: '羽毛球AA计算器', path: '/pages/setup/setup' }; },
    onShareTimeline() { return { title: '羽毛球AA计算器' }; }
});
