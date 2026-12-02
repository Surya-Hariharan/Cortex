const assert = require('node:assert/strict');
const { test } = require('node:test');
const { generateKeyPairSync } = require('node:crypto');
const { EventEmitter } = require('node:events');
const dgram = require('node:dgram');
const { PeerDiscovery, _signPayload, _exportPublicKeyDer } = require('../src/main/services/network/peerDiscovery');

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

test('signed discovery enforces freshness and exposes only peer display metadata', () => {
    const discovery = new PeerDiscovery();
    discovery._experimental = true;
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    function packet(timestamp) {
        const payload = JSON.stringify({ peerId: 'abcdef012345', name: 'Peer alias', ts: timestamp });
        return Buffer.from(JSON.stringify({
            magic: 'CORTEX_MESH_V1', payload, sig: _signPayload(privateKey, payload),
            publicKey: _exportPublicKeyDer(publicKey),
        }));
    }
    const source = { address: '127.0.0.1', port: 41234 };
    discovery._handleMessage(packet(Date.now() - 60_000), source);
    assert.deepEqual(discovery.getPeers(), []);
    const timestamp = Date.now();
    discovery._handleMessage(packet(timestamp), source);
    assert.deepEqual(discovery.getPeers(), [{ id: 'abcdef012345', name: 'Peer alias', lastSeen: 'now', status: 'online' }]);
    let notifications = 0;
    discovery.onPeersChanged = () => { notifications++; };
    discovery._handleMessage(packet(timestamp), source);
    assert.equal(discovery.peers.get('abcdef012345').announcementTime, timestamp);
    discovery.stop();
    assert.equal(notifications, 1);
    assert.deepEqual(discovery.getPeers(), []);
});

test('stopping discovery before bind completes leaves no active socket or timer', (t) => {
    const socket = new EventEmitter();
    let afterBind;
    socket.bind = (_port, callback) => { afterBind = callback; };
    socket.close = t.mock.fn();
    socket.setBroadcast = t.mock.fn();
    t.mock.method(dgram, 'createSocket', () => socket);
    const discovery = new PeerDiscovery();
    discovery.start();
    discovery.stop();
    afterBind();
    assert.equal(socket.close.mock.callCount(), 1);
    assert.equal(socket.setBroadcast.mock.callCount(), 0);
    assert.equal(discovery.broadcastTimer, null);
    assert.equal(discovery.cleanupTimer, null);
});
