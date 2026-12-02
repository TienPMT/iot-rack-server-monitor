// Broker MQTT 3.1.1 tối giản qua page.routeWebSocket: trả CONNACK, SUBACK, PINGRESP,
// và gửi một PUBLISH telemetry sau khi client subscribe. Không có kết nối mạng thật.
function remainingLength(n) {
  const out = [];
  do {
    let b = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) b |= 0x80;
    out.push(b);
  } while (n > 0);
  return out;
}

function publishPacket(topic, payload) {
  const t = Buffer.from(topic, 'utf8');
  const p = Buffer.from(payload, 'utf8');
  const body = Buffer.concat([Buffer.from([t.length >> 8, t.length & 0xff]), t, p]);
  return Buffer.concat([Buffer.from([0x30, ...remainingLength(body.length)]), body]);
}

export async function mockMqttBroker(page, url, { topic, messages }) {
  const seen = [];
  await page.routeWebSocket(url, (ws) => {
    ws.onMessage((msg) => {
      const buf = typeof msg === 'string' ? Buffer.from(msg, 'binary') : Buffer.from(msg);
      const type = buf[0] >> 4;
      seen.push(type);
      if (type === 1) {
        ws.send(Buffer.from([0x20, 0x02, 0x00, 0x00])); // CONNACK accepted
      } else if (type === 8) {
        let i = 1;
        while (buf[i] & 0x80) i++;
        i++;
        ws.send(Buffer.from([0x90, 0x03, buf[i], buf[i + 1], 0x00])); // SUBACK QoS0
        messages.forEach((m) => ws.send(publishPacket(topic, JSON.stringify(m))));
      } else if (type === 12) {
        ws.send(Buffer.from([0xd0, 0x00])); // PINGRESP
      }
    });
  });
  return { seen };
}
