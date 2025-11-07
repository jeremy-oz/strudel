/*
cyclewheel.mjs - Circular cycle visualization for Strudel patterns
Copyright (C) 2025 Strudel contributors
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Affero General Public License for more details. You should have received a copy of the GNU Affero General Public License along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { Pattern } from '@strudel/core';
import { getDrawContext } from './draw.mjs';

// Generate consistent color from string using hash
function stringToColor(str) {
  if (!str) return '#888888';

  // Simple hash function
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
    hash = hash & hash; // Convert to 32bit integer
  }

  // Generate pleasant colors with good saturation and lightness
  const hue = Math.abs(hash % 360);
  const saturation = 65 + (Math.abs(hash >> 8) % 20); // 65-85%
  const lightness = 55 + (Math.abs(hash >> 16) % 15); // 55-70%

  return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
}

// Extract meaningful value for color generation (similar to getValue in pianoroll)
function getColorKey(event) {
  let { value } = event;
  if (typeof value !== 'object') {
    return String(value);
  }

  // Prioritize sample name, then note, then other values
  const { s, note, n, freq } = value;
  if (s) return s;
  if (note) return String(note);
  if (n !== undefined) return String(n);
  if (freq) return String(freq);

  return JSON.stringify(value);
}

// Get color for an event (use explicit color or generate from value)
function getEventColor(event) {
  // First, check if event has explicit color (set via .color() control)
  if (event.value && typeof event.value === 'object' && event.value.color) {
    return event.value.color;
  }

  // Otherwise, generate consistent color based on value
  const colorKey = getColorKey(event);
  return stringToColor(colorKey);
}

export function getCycleWheelPainter(options = {}) {
  let {
    radiusRatio = 0.8,    // Size of the wheel relative to canvas
    innerRatio = 0.3,     // Size of inner circle (donut effect)
    showLabels = true,
    showPlayhead = true,
    backgroundColor = 'transparent',
    playheadColor = '#ffffff',
    centerColor = '#1a1a1a',
    borderColor = '#333',
    borderWidth = 2,
  } = options;

  return (ctx, time, haps, drawTime) => {
    if (!ctx || !ctx.canvas) return;

    const canvas = ctx.canvas;
    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const outerRadius = Math.min(width, height) / 2 * radiusRatio;
    const innerRadius = outerRadius * innerRatio;

    // Clear the canvas
    if (backgroundColor !== 'transparent') {
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.clearRect(0, 0, width, height);
    }

    // Get events for the current cycle
    const cycleStart = Math.floor(time);
    const cycleEnd = cycleStart + 1;
    const cycleTime = time - cycleStart; // Position within cycle (0-1)

    // Filter haps to current cycle
    const cycleHaps = haps.filter(hap => {
      const hapStart = hap.whole.begin.valueOf();
      const hapEnd = hap.whole.end.valueOf();
      return (hapStart >= cycleStart && hapStart < cycleEnd) ||
             (hapEnd > cycleStart && hapEnd <= cycleEnd) ||
             (hapStart < cycleStart && hapEnd > cycleEnd);
    });

    // Sort haps by start time
    const sortedHaps = cycleHaps.sort((a, b) =>
      a.whole.begin.valueOf() - b.whole.begin.valueOf()
    );

    // Detect overlapping events and assign layers
    const hapsWithLayers = sortedHaps.map(hap => ({
      hap,
      start: Math.max(hap.whole.begin.valueOf() - cycleStart, 0),
      end: Math.min(hap.whole.end.valueOf() - cycleStart, 1),
      layer: 0
    }));

    // Assign layers to overlapping events
    for (let i = 0; i < hapsWithLayers.length; i++) {
      const current = hapsWithLayers[i];
      const overlapping = [];

      for (let j = 0; j < hapsWithLayers.length; j++) {
        if (i === j) continue;
        const other = hapsWithLayers[j];

        // Check if events overlap
        if (current.start < other.end && current.end > other.start) {
          overlapping.push(other);
        }
      }

      // Find first available layer
      if (overlapping.length > 0) {
        const usedLayers = overlapping.map(h => h.layer);
        let layer = 0;
        while (usedLayers.includes(layer)) {
          layer++;
        }
        current.layer = layer;
      }
    }

    // Calculate total number of layers
    const maxLayer = Math.max(...hapsWithLayers.map(h => h.layer), 0);
    const numLayers = maxLayer + 1;

    // Draw cycle sections with layers
    hapsWithLayers.forEach(({ hap, start, end, layer }) => {
      const startAngle = (start * 2 * Math.PI) - Math.PI / 2;
      const endAngle = (end * 2 * Math.PI) - Math.PI / 2;
      const color = getEventColor(hap);

      // Calculate ring dimensions for this layer
      const ringThickness = (outerRadius - innerRadius) / numLayers;
      const layerInnerRadius = innerRadius + (layer * ringThickness);
      const layerOuterRadius = layerInnerRadius + ringThickness;

      // Draw the section as an arc segment (not a pie slice)
      ctx.beginPath();
      ctx.arc(centerX, centerY, layerOuterRadius, startAngle, endAngle);
      ctx.arc(centerX, centerY, layerInnerRadius, endAngle, startAngle, true);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = borderWidth;
      ctx.stroke();

      // Draw labels
      if (showLabels && (end - start) > 0.05) { // Only show label if section is large enough
        const midAngle = (startAngle + endAngle) / 2;
        const labelRadius = (layerOuterRadius + layerInnerRadius) / 2;
        const labelX = centerX + Math.cos(midAngle) * labelRadius;
        const labelY = centerY + Math.sin(midAngle) * labelRadius;

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Get value to display
        let displayValue = hap.value;
        if (typeof displayValue === 'object') {
          displayValue = displayValue.s || displayValue.note || displayValue.n || JSON.stringify(displayValue);
        }
        displayValue = String(displayValue).substring(0, 10); // Limit length

        ctx.fillText(displayValue, labelX, labelY);
      }

      // Draw division lines between sections
      ctx.beginPath();
      ctx.moveTo(
        centerX + Math.cos(endAngle) * layerInnerRadius,
        centerY + Math.sin(endAngle) * layerInnerRadius
      );
      ctx.lineTo(
        centerX + Math.cos(endAngle) * layerOuterRadius,
        centerY + Math.sin(endAngle) * layerOuterRadius
      );
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = borderWidth;
      ctx.stroke();
    });

    // Draw inner circle (donut hole)
    ctx.beginPath();
    ctx.arc(centerX, centerY, innerRadius, 0, 2 * Math.PI);
    ctx.fillStyle = centerColor;
    ctx.fill();

    // Draw playhead (rotating ray)
    if (showPlayhead) {
      const currentAngle = (cycleTime * 2 * Math.PI) - Math.PI / 2;

      // Main ray
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(
        centerX + Math.cos(currentAngle) * outerRadius,
        centerY + Math.sin(currentAngle) * outerRadius
      );
      ctx.strokeStyle = playheadColor;
      ctx.lineWidth = 4;
      ctx.stroke();

      // Dot at the end
      ctx.beginPath();
      ctx.arc(
        centerX + Math.cos(currentAngle) * outerRadius,
        centerY + Math.sin(currentAngle) * outerRadius,
        8,
        0,
        2 * Math.PI
      );
      ctx.fillStyle = playheadColor;
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Draw center dot
    ctx.beginPath();
    ctx.arc(centerX, centerY, 10, 0, 2 * Math.PI);
    ctx.fillStyle = playheadColor;
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = borderWidth;
    ctx.stroke();

    // If no events, show message
    if (hapsWithLayers.length === 0) {
      ctx.fillStyle = '#888';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No events in cycle', centerX, centerY);
    }
  };
}

/**
 * Visualizes a pattern as a circular "cycle wheel", showing how events are distributed within a cycle.
 * The circle is divided into colored sections, each representing an event. A rotating ray shows the current playback position.
 *
 * @name cyclewheel
 * @param {Object} options - Configuration options
 * @param {number} radiusRatio - Size of the wheel relative to canvas (default: 0.8)
 * @param {number} innerRatio - Size of inner circle for donut effect (default: 0.3)
 * @param {boolean} showLabels - Display event labels (default: true)
 * @param {boolean} showPlayhead - Show rotating playhead ray (default: true)
 * @param {string} backgroundColor - Background color (default: 'transparent')
 * @param {string} playheadColor - Color of the playhead ray (default: '#ffffff')
 * @param {string} centerColor - Color of the center circle (default: '#1a1a1a')
 * @param {string} borderColor - Color of borders (default: '#333')
 * @param {number} borderWidth - Width of borders (default: 2)
 * @example
 * s("bd hh*3 sd hh")
 * .cyclewheel({ showLabels: true })
 */
Pattern.prototype.cyclewheel = function (options = {}) {
  return this.onPaint(getCycleWheelPainter(options));
};

// Alias
Pattern.prototype.circleview = Pattern.prototype.cyclewheel;
