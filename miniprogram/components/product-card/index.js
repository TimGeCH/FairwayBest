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
      // Prevent card tap from firing
      e.stopPropagation && e.stopPropagation()
      this.triggerEvent('addcart', { product: this.data.product })
    }
  }
})
