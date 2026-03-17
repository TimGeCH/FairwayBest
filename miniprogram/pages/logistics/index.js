var cloudData = require('../../utils/cloud-data');

Page({
  data: {
    timeline: [],
  },

  onLoad: function () {
    // TODO: fetch real logistics data from cloud when logistics system is ready
    this.setData({ timeline: cloudData.logisticsTimeline });
  },
});
