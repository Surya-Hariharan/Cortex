const assert = require('node:assert/strict');
const { test } = require('node:test');
const { PeerDiscovery } = require('../src/main/services/network/peerDiscovery');

test('LAN discovery sends an alias and ignores invalid peer announcements', (t) => {
    const sender = new PeerDiscovery();
    const receiver = new PeerDiscovery();
    sender._experimental = false;
    receiver._experimental = false;
    let announcement;
    sender.running = true;
    sender.socket = { send: (message) => { announcement = message; } };
    t.mock.method(sender, '_getBroadcastAddresses', () => ['127.0.0.1']);
    sender._broadcast();

    const advert = JSON.parse(announcement);
    assert.match(advert.name, /^Cortex [a-f0-9]{4}$/);
    assert.equal(advert.docs, undefined);
    assert.equal(advert.os, undefined);
    const origin = { address: '127.0.0.1', port: 41234 };
    receiver._handleMessage(Buffer.from(JSON.stringify({ ...advert, peerId: ['invalid'] })), origin);
    receiver._handleMessage(Buffer.from(JSON.stringify({ ...advert, name: 'x'.repeat(3000) })), origin);
    assert.deepEqual(receiver.getPeers(), []);
    receiver._handleMessage(announcement, origin);
    assert.equal(receiver.getPeers()[0].id, sender.peerId);
});
