var mockData = require('../../utils/mock-data');

Page({
  data: {
    timeline: [],
  },

  onLoad: function () {
    this.setData({ timeline: mockData.logisticsTimeline });
  },
});
