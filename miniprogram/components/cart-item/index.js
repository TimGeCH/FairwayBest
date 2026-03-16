Component({
  properties: {
    item: {
      type: Object,
      value: {}
    }
  },

  methods: {
    onQuantityChange(e) {
      this.triggerEvent('quantitychange', {
        cartItemId: this.data.item.cartItemId,
        quantity: e.detail.quantity
      })
    },

    onRemove() {
      this.triggerEvent('remove', {
        cartItemId: this.data.item.cartItemId
      })
    }
  }
})
