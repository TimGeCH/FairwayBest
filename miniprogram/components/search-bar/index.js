Component({
  properties: {
    placeholder: {
      type: String,
      value: '搜索装备、服饰...'
    },
    value: {
      type: String,
      value: ''
    }
  },

  methods: {
    onInput(e) {
      this.setData({ value: e.detail.value })
    },

    onConfirm(e) {
      this.triggerEvent('search', { value: e.detail.value })
    },

    onFocus() {
      this.triggerEvent('focus')
    }
  }
})
