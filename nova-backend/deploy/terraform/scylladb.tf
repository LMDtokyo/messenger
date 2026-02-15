resource "hcloud_server" "scylladb" {
  count       = var.scylladb_count
  name        = "scylla-${count.index + 1}"
  server_type = var.scylladb_server_type
  location    = var.location
  image       = "ubuntu-22.04"
  ssh_keys    = [hcloud_ssh_key.nova.id]
  firewall_ids = [hcloud_firewall.scylladb.id]

  network {
    network_id = hcloud_network.nova.id
    ip         = "10.0.1.${10 + count.index}"
  }

  user_data = <<-CLOUD_INIT
    #cloud-config
    package_update: true
    packages:
      - apt-transport-https
      - gnupg2

    runcmd:
      - |
        apt-key adv --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys 5e08fbd8b5d6ec9c
        echo "deb http://downloads.scylladb.com/deb/ubuntu jammy/scylladb-5.4 non-free" > /etc/apt/sources.list.d/scylla.list
        apt-get update
        apt-get install -y scylla

      - |
        cat > /etc/scylla/scylla.yaml <<'EOF'
        cluster_name: 'nova'
        num_tokens: 256
        seed_provider:
          - class_name: org.apache.cassandra.locator.SimpleSeedProvider
            parameters:
              - seeds: "10.0.1.10"
        listen_address: 10.0.1.${10 + ${count.index}}
        rpc_address: 10.0.1.${10 + ${count.index}}
        endpoint_snitch: GossipingPropertyFileSnitch
        compaction_throughput_mb_per_sec: 256
        EOF

      - scylla_setup --no-raid-setup --no-ntp-setup --nic eth0
      - systemctl enable scylla-server
      - systemctl start scylla-server
  CLOUD_INIT

  depends_on = [hcloud_network_subnet.nova]

  lifecycle {
    ignore_changes = [user_data]
  }
}
