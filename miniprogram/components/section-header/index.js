Component({
  properties: {
    title: {
      type: String,
      value: ''
    },
    showMore: {
      type: Boolean,
      value: true
    },
    moreText: {
      type: String,
      value: '查看全部'
    }
  },

  methods: {
    onTapMore() {
      this.triggerEvent('more')
    }
  }
})
