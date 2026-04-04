function checkPreOrder(labels) {
  if (!Array.isArray(labels)) return false;
  for (var i = 0; i < labels.length; i++) {
    if (typeof labels[i] === 'string' && labels[i].indexOf('预定') !== -1) return true;
  }
  return false;
}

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
      var canPreOrder = checkPreOrder(product.labels)
      if (!canPreOrder && product.stock !== undefined && product.stock <= 0) {
        wx.showToast({ title: '该商品已售罄', icon: 'none' })
        return
      }
      this.triggerEvent('addcart', { product: product })
    }
  }
})
