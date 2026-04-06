// pages/share-view/share-view.js
const { formatDate, formatMoney } = require('../../utils/calculator');

Page({
  data: {
    record: null,
    error: false,
    rawCompact: null
  },

  onLoad(options) {
    console.log('[share-view] onLoad options:', JSON.stringify(options));

    const raw = options.d;
    if (!raw) {
      console.error('[share-view] options.d is empty');
      this.setData({ error: true });
      return;
    }

    let data;
    // WeChat 有时会自动解码 query param，有时不会，需要兼容两种情况
    try {
      // 尝试1：直接 JSON.parse（WeChat 已自动解码）
      data = JSON.parse(raw);
    } catch (e1) {
      try {
        // 尝试2：先 decodeURIComponent 再解析
        data = JSON.parse(decodeURIComponent(raw));
      } catch (e2) {
        console.error('[share-view] parse failed', e1, e2, 'raw=', raw);
        this.setData({ error: true });
        return;
      }
    }

    console.log('[share-view] parsed data:', JSON.stringify(data));

    if (!data || !data.c || !Array.isArray(data.c)) {
      console.error('[share-view] invalid data structure');
      this.setData({ error: true });
      return;
    }

    // 解析 v1/v2 兼容格式
    let costs = [];
    let slotDetails = [];
    const totalNum = parseFloat(data.t) || 0;

    if (data.v === 2) {
      // V2 格式：全量细节
      costs = (data.c || []).map(item => {
        const actualNum = parseFloat(item[4] || 0);
        return {
          name: item[0],
          courtCostStr: item[1] || '0.00',
          shuttlecockCostStr: item[2] || '0.00',
          paidStr: item[3] || '0.00',
          actualAmountStr: formatMoney(Math.abs(actualNum)),
          paidCourtFee: parseFloat(item[3]) || 0,
          actualAmount: actualNum,
          isCollect: actualNum >= 0,
          total: formatMoney((parseFloat(item[1]) || 0) + (parseFloat(item[2]) || 0))
        };
      });

      slotDetails = (data.s || []).map(item => ({
        startHour: item[0],
        endHour: item[1],
        duration: item[2],
        courtCount: item[3],
        courtRateName: item[4],
        totalCostStr: item[5],
        shuttlecockSummary: item[6] || ''
      }));

    } else {
      // V1 兼容格式：[name, total, actual, isCollect]
      costs = (data.c || []).map(item => ({
        name: item[0],
        total: item[1],
        actual: item[2],
        isCollect: item[3] === 1,
        actualAmountStr: item[2]
      }));
    }

    const avg = costs.length > 0 ? formatMoney(totalNum / costs.length) : '0.00';

    this.setData({
      rawCompact: data,
      record: {
        dateDisplay: formatDate(data.d || ''),
        notes: data.n || '',
        total: data.t || '0.00',
        avg,
        costs,
        slotDetails
      }
    });

    wx.setNavigationBarTitle({
      title: `${formatDate(data.d || '')} 费用详情`
    });
  },

  onShareAppMessage() {
    const { record, rawCompact } = this.data;
    if (!record || !rawCompact) {
      return { title: '羽毛球AA费用详情', path: '/pages/setup/setup' };
    }
    const encoded = encodeURIComponent(JSON.stringify(rawCompact));
    return {
      title: `🏸 羽毛球AA费用 | ${record.dateDisplay} | 共 ¥${record.total}`,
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
