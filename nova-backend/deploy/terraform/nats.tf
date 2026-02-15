resource "hcloud_server" "nats" {
  count       = var.nats_count
  name        = "nats-${count.index + 1}"
  server_type = var.nats_server_type
  location    = var.location
  image       = "ubuntu-22.04"
  ssh_keys    = [hcloud_ssh_key.nova.id]
  firewall_ids = [hcloud_firewall.nats.id]

  network {
    network_id = hcloud_network.nova.id
    ip         = "10.0.1.${20 + count.index}"
  }

  user_data = <<-CLOUD_INIT
    #cloud-config
    package_update: true

    runcmd:
      - |
        curl -L https://github.com/nats-io/nats-server/releases/download/v2.10.22/nats-server-v2.10.22-linux-amd64.tar.gz | tar xz
        mv nats-server-v2.10.22-linux-amd64/nats-server /usr/local/bin/
        useradd -r -s /bin/false nats
        mkdir -p /var/lib/nats /etc/nats
        chown nats:nats /var/lib/nats

      - |
        cat > /etc/nats/nats.conf <<'EOF'
        server_name: nats-${count.index + 1}
        listen: 0.0.0.0:4222

        jetstream {
          store_dir: /var/lib/nats
          max_mem: 1G
          max_file: 10G
        }

        cluster {
          name: nova-nats
          listen: 0.0.0.0:6222
          routes: [
            nats-route://10.0.1.20:6222
            nats-route://10.0.1.21:6222
            nats-route://10.0.1.22:6222
          ]
        }
        EOF

      - |
        cat > /etc/systemd/system/nats.service <<'EOF'
        [Unit]
        Description=NATS JetStream Server
        After=network.target
        [Service]
        Type=simple
        User=nats
        ExecStart=/usr/local/bin/nats-server -c /etc/nats/nats.conf
        Restart=always
        RestartSec=5
        LimitNOFILE=65536
        [Install]
        WantedBy=multi-user.target
        EOF

      - systemctl daemon-reload
      - systemctl enable nats
      - systemctl start nats
  CLOUD_INIT

  depends_on = [hcloud_network_subnet.nova]

  lifecycle {
    ignore_changes = [user_data]
  }
}
