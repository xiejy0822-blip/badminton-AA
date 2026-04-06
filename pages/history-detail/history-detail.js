// pages/history-detail/history-detail.js
const app = getApp();
const { formatMoney, formatDate, getShuttlecockDetails } = require('../../utils/calculator');

Page({
    data: {
        record: null,
        exporting: false,
        canvasW: 750,
        canvasH: 1400
    },

    onLoad(options) {
        const id = options.id;
        const raw = (app.globalData.gameRecords || []).find(r => r.id === id);
        if (!raw) { wx.navigateBack(); return; }

        const courtRates = app.globalData.courtRates || [];
        const shuttlecocks = app.globalData.shuttlecocks || [];

        // 丰富参与者数据
        const participantCosts = raw.participantCosts.map(p => ({
            ...p,
            courtCostStr: formatMoney(p.courtCost),
            shuttlecockCostStr: formatMoney(p.shuttlecockCost),
            paidStr: formatMoney(p.paidCourtFee),
            totalCostStr: formatMoney(p.totalCost),
            actualAmountStr: formatMoney(Math.abs(p.actualAmount))
        }));

        // 丰富时间段数据
        const slotDetails = raw.timeSlots.map(slot => {
            const rate = courtRates.find(r => r.id === slot.selectedCourtRateId) || { name: '未知', hourlyRate: 0 };
            const courtCost = rate.hourlyRate * slot.courtCount;
            const scDetails = getShuttlecockDetails(slot, shuttlecocks);
            const scCost = scDetails.reduce((s, d) => s + d.price * d.count, 0);
            const shuttlecockSummary = scDetails.map(d => `${d.name}×${d.count}`).join('，');
            const participantTags = slot.participants.map(name => {
                const ratio = slot.participantRatios && slot.participantRatios[name] !== undefined
                    ? slot.participantRatios[name] : 1;
                const paid = slot.courtPayers && slot.courtPayers[name] || 0;
                let tagClass = 'green';
                if (ratio === 0) tagClass = 'gray';
                else if (ratio < 1) tagClass = 'yellow';
                if (paid > 0) tagClass = 'blue';
                return { name, tagClass, ratioText: ratio !== 1 ? `${Math.round(ratio * 100)}%` : '', paidText: paid > 0 ? `¥${paid}` : '' };
            });
            return {
                id: slot.id, startHour: slot.startHour, endHour: slot.endHour,
                courtRateName: rate.name, courtCount: slot.courtCount,
                courtCostStr: formatMoney(courtCost),
                totalCostStr: formatMoney(courtCost + scCost),
                shuttlecockSummary, participantTags
            };
        });

        this.setData({
            record: {
                ...raw,
                dateDisplay: formatDate(raw.date),
                totalAmountStr: formatMoney(raw.totalAmount),
                participantCosts,
                slotDetails
            }
        });

        wx.setNavigationBarTitle({ title: formatDate(raw.date) });
    },

    deleteRecord() {
        wx.showModal({
            title: '确认删除', content: '删除后无法恢复，确定吗？', confirmColor: '#ef4444',
            success: res => {
                if (!res.confirm) return;
                const id = this.data.record.id;
                const newRecords = app.globalData.gameRecords.filter(r => r.id !== id);
                app.saveData('gameRecords', newRecords);
                wx.showToast({ title: '已删除', icon: 'success' });
                setTimeout(() => wx.navigateBack(), 800);
            }
        });
    },

    // ===== Canvas 导出图片 =====
    exportImage() {
        wx.getSetting({
            success: res => {
                if (!res.authSetting['scope.writePhotosAlbum']) {
                    wx.authorize({
                        scope: 'scope.writePhotosAlbum', success: () => this._drawAndSave(), fail: () => {
                            wx.showModal({ title: '需要相册权限', content: '请在设置中允许访问相册', showCancel: false });
                        }
                    });
                } else {
                    this._drawAndSave();
                }
            }
        });
    },

    _drawAndSave() {
        this.setData({ exporting: true });
        const record = this.data.record;

        // 动态计算画布高度
        const headerH = 360;
        const rowH = 100;
        const participantH = record.participantCosts.length * rowH + 80;
        const slotH = record.slotDetails.length * 200 + 80;
        const totalH = headerH + participantH + slotH + 120;

        const W = 750;
        const H = Math.max(totalH, 800);

        this.setData({ canvasW: W, canvasH: H });

        setTimeout(() => {
            const ctx = wx.createCanvasContext('exportCanvas', this);

            // 背景
            ctx.setFillStyle('#f0fdf4');
            ctx.fillRect(0, 0, W, H);

            // 白色卡片区
            this._roundRect(ctx, 24, 24, W - 48, H - 48, 32, '#ffffff');

            // ---- 标题 ----
            ctx.setTextAlign('center');
            ctx.font = '28px sans-serif';
            ctx.setFillStyle('#374151');
            ctx.fillText('羽毛球AA计算器', W / 2, 80);

            ctx.font = 'bold 36px sans-serif';
            ctx.setFillStyle('#111827');
            ctx.fillText(record.dateDisplay, W / 2, 136);

            if (record.notes) {
                ctx.font = '24px sans-serif';
                ctx.setFillStyle('#6b7280');
                ctx.fillText(record.notes, W / 2, 176);
            }

            // 总金额框
            this._roundRect(ctx, 80, 200, W - 160, 120, 20, '#d1fae5');
            ctx.font = '24px sans-serif';
            ctx.setFillStyle('#059669');
            ctx.fillText('本次总费用', W / 2, 236);
            ctx.font = 'bold 56px sans-serif';
            ctx.setFillStyle('#047857');
            ctx.fillText('Y' + record.totalAmountStr, W / 2, 300);

            // ---- 分割线 ----
            let y = 348;
            ctx.setStrokeStyle('#e5e7eb');
            ctx.setLineWidth(1);
            ctx.beginPath(); ctx.moveTo(48, y); ctx.lineTo(W - 48, y); ctx.stroke();
            y += 40;

            // ---- 个人明细表头 ----
            ctx.setTextAlign('left');
            ctx.font = 'bold 26px sans-serif';
            ctx.setFillStyle('#374151');
            ctx.fillText('个人费用明细', 64, y);
            y += 40;

            record.participantCosts.forEach(p => {
                // 头像圆
                ctx.setFillStyle('#10b981');
                ctx.beginPath(); ctx.arc(100, y + 16, 28, 0, Math.PI * 2); ctx.fill();
                ctx.font = '22px sans-serif'; ctx.setFillStyle('#fff'); ctx.setTextAlign('center');
                ctx.fillText(p.name[0], 100, y + 24);

                // 姓名
                ctx.setTextAlign('left'); ctx.setFillStyle('#111827');
                ctx.font = 'bold 28px sans-serif';
                ctx.fillText(p.name, 144, y + 8);

                // 子标题
                ctx.font = '20px sans-serif'; ctx.setFillStyle('#9ca3af');
                ctx.fillText('场地Y' + p.courtCostStr + ' + 球Y' + p.shuttlecockCostStr, 144, y + 36);
                if (p.paidCourtFee > 0) {
                    ctx.setFillStyle('#3b82f6');
                    ctx.fillText('垫付: Y' + p.paidStr, 144, y + 56);
                }

                // 右侧金额
                ctx.setTextAlign('right');
                ctx.font = '22px sans-serif'; ctx.setFillStyle('#9ca3af');
                ctx.fillText('应付 Y' + p.totalCostStr, W - 64, y);
                ctx.font = 'bold 30px sans-serif';
                ctx.setFillStyle(p.actualAmount >= 0 ? '#ef4444' : '#10b981');
                ctx.fillText(
                    (p.actualAmount >= 0 ? '收' : '给') + ' Y' + p.actualAmountStr,
                    W - 64, y + 38
                );

                y += rowH;
            });

            // 分割线
            y += 8;
            ctx.setStrokeStyle('#e5e7eb');
            ctx.beginPath(); ctx.moveTo(48, y); ctx.lineTo(W - 48, y); ctx.stroke();
            y += 32;

            // ---- 时间段 ----
            ctx.setTextAlign('left'); ctx.font = 'bold 26px sans-serif'; ctx.setFillStyle('#374151');
            ctx.fillText('时间段', 64, y);
            y += 40;

            record.slotDetails.forEach(slot => {
                this._roundRect(ctx, 48, y, W - 96, 160, 16, '#f9fafb');
                ctx.setFillStyle('#111827'); ctx.font = 'bold 28px sans-serif'; ctx.setTextAlign('left');
                ctx.fillText(slot.startHour + ':00-' + slot.endHour + ':00', 80, y + 36);
                ctx.setFillStyle('#10b981'); ctx.setTextAlign('right');
                ctx.fillText('Y' + slot.totalCostStr, W - 80, y + 36);
                ctx.setTextAlign('left'); ctx.font = '22px sans-serif'; ctx.setFillStyle('#6b7280');
                ctx.fillText('场地: ' + slot.courtRateName + ' x' + slot.courtCount + '片', 80, y + 72);
                if (slot.shuttlecockSummary) ctx.fillText('用球: ' + slot.shuttlecockSummary, 80, y + 100);
                const names = slot.participantTags.map(t => t.name + (t.ratioText ? ' ' + t.ratioText : '')).join('  ');
                ctx.fillText('参与: ' + names, 80, y + 132);
                y += 180;
            });

            // 水印
            ctx.setTextAlign('center'); ctx.font = '20px sans-serif'; ctx.setFillStyle('#d1d5db');
            ctx.fillText('由羽毛球AA计算器生成', W / 2, H - 40);

            ctx.draw(false, () => {
                setTimeout(() => {
                    wx.canvasToTempFilePath({
                        canvasId: 'exportCanvas',
                        success: res => {
                            wx.saveImageToPhotosAlbum({
                                filePath: res.tempFilePath,
                                success: () => {
                                    this.setData({ exporting: false });
                                    wx.showToast({ title: '图片已保存到相册', icon: 'success', duration: 2500 });
                                },
                                fail: () => {
                                    this.setData({ exporting: false });
                                    wx.showToast({ title: '保存失败，请授权相册权限', icon: 'none' });
                                }
                            });
                        },
                        fail: () => {
                            this.setData({ exporting: false });
                            wx.showToast({ title: '图片生成失败', icon: 'none' });
                        }
                    }, this);
                }, 300);
            });
        }, 100);
    },

    // 辅助：绘制圆角矩形
    _roundRect(ctx, x, y, w, h, r, color) {
        ctx.setFillStyle(color);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.arcTo(x + w, y, x + w, y + r, r);
        ctx.lineTo(x + w, y + h - r);
        ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
        ctx.lineTo(x + r, y + h);
        ctx.arcTo(x, y + h, x, y + h - r, r);
        ctx.lineTo(x, y + r);
        ctx.arcTo(x, y, x + r, y, r);
        ctx.closePath();
        ctx.fill();
    },

    // 分享历史记录
    onShareAppMessage() {
        const record = this.data.record;
        if (!record || !record.participantCosts || record.participantCosts.length === 0) {
            wx.showToast({ title: '没有可分享的数据', icon: 'none' });
            return { title: '羽毛球AA计算器', path: '/pages/setup/setup' };
        }

        // history-detail 的 participantCosts 刚好就是计算好的对象
        const compact = {
            v: 2,
            d: record.date || record.dateDisplay.replace(/ .*$/, ''),
            n: record.notes || '',
            t: record.totalAmountStr || '0.00',
            // 个人费用: [name, courtCost, scCost, paid, actual]
            c: record.participantCosts.map(p => [
                p.name,
                p.courtCostStr || formatMoney(p.courtCost), 
                p.shuttlecockCostStr || formatMoney(p.shuttlecockCost),
                p.paidStr || formatMoney(p.paidCourtFee),
                p.actualAmountStr || formatMoney(Math.abs(p.actualAmount))
            ]),
            // 时间段: [start, end, duration, courtCount, rateName, totalCost, scSummary]
            s: (record.slotDetails || []).map(slot => [
                slot.startHour,
                slot.endHour,
                slot.duration || (slot.endHour - slot.startHour),
                slot.courtCount,
                slot.courtRateName,
                slot.totalCostStr,
                slot.shuttlecockSummary || ''
            ])
        };

        const encoded = encodeURIComponent(JSON.stringify(compact));
        return {
            title: `🏸 羽毛球AA费用 | ${record.dateDisplay} | 共 ¥${compact.t}`,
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
