Component({
  properties: {
    quantity: {
      type: Number,
      value: 1
    },
    min: {
      type: Number,
      value: 1
    },
    max: {
      type: Number,
      value: 99
    }
  },

  methods: {
    onDecrease() {
      if (this.data.quantity <= this.data.min) return
      const quantity = this.data.quantity - 1
      this.triggerEvent('change', { quantity })
    },

    onIncrease() {
      if (this.data.quantity >= this.data.max) return
      const quantity = this.data.quantity + 1
      this.triggerEvent('change', { quantity })
    }
  }
})
