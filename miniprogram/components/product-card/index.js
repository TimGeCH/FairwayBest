Component({
  properties: {
    product: {
      type: Object,
      value: {}
    },
    cardStyle: {
      type: String,
      value: 'vertical'
    }
  },

  methods: {
    onTapCard() {
      this.triggerEvent('cardtap', { product: this.data.product })
    },

    onAddCart(e) {
      e.stopPropagation && e.stopPropagation()
      var product = this.data.product
      if (product.stock !== undefined && product.stock <= 0) {
        wx.showToast({ title: '该商品已售罄', icon: 'none' })
        return
      }
      this.triggerEvent('addcart', { product: product })
    }
  }
})
