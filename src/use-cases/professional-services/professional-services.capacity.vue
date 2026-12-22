<template>
  <div class="helio-resources" aria-label="Resource planning">
    <RevoGrid
      ref="grid"
      class="helio-capacity-grid cell-border"
      :theme="dark ? 'darkCompact' : 'compact'"
      :columns="capacityColumns"
      :source="capacity"
      :row-size="45"
      :readonly="true"
      :hide-attribution="true"
      stretch="all"
      aria-label="Daily consultant bookings"
      @aftergridrender="bookingGridRendered"
      @afterfocus="handleFocus"
    />
    <div class="helio-breakdown" aria-live="polite">
      <div class="helio-selected">
        <span>Selected day</span>
        <strong
          ><img class="helio-avatar" :src="detail.portrait" alt="" />{{
            detail.name
          }}</strong
        >
        <span :class="{ 'helio-status--risk': detail.overloaded }">{{
          detail.total
        }}</span>
      </div>
      <div class="helio-assignments">
        <p v-if="!detail.items.length">
          No assignments on this day. Free for new work.
        </p>
        <div
          v-for="item in detail.items"
          :key="item.id"
          class="helio-assignment"
        >
          <i class="helio-dot" :data-tone="item.tone" />
          <span
            >{{ item.task
            }}<span class="helio-secondary"> · {{ item.role }}</span></span
          >
          <span class="helio-secondary">{{ item.client }}</span>
          <span class="helio-secondary">{{ item.dates }}</span>
          <span>{{ item.load }}%</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import RevoGrid from '@revolist/vue3-datagrid';
import type { FocusAfterRenderEvent } from '@revolist/revogrid';
import {
  bookingGridRendered,
  capacityColumns,
  focusBooking,
  focusedBooking,
} from './professional-services.capacity-grid';
import {
  capacityDetails,
  type Capacity,
  type ResourceSelection,
} from './professional-services.capacity';

const props = defineProps<{
  dark: boolean;
  capacity: Capacity;
  selected: ResourceSelection;
}>();
const emit = defineEmits<{ select: [selection: ResourceSelection] }>();
const detail = computed(() => capacityDetails(props.capacity, props.selected));
const grid = ref<InstanceType<typeof RevoGrid>>();
watch(
  () => [grid.value, props.capacity, props.selected] as const,
  ([instance, capacity, selected]) =>
    void focusBooking(instance?.$el, capacity, selected),
  { flush: 'post', immediate: true },
);

function handleFocus(event: CustomEvent<FocusAfterRenderEvent>) {
  const selected = focusedBooking(event.detail);
  if (selected) emit('select', selected);
}
</script>
