terraform {
  required_version = ">= 1.5"
  required_providers {
    hcloud = {
      source  = "hetznercloud/hcloud"
      version = "~> 1.45"
    }
  }
}

provider "hcloud" {
  token = var.hcloud_token
}

resource "hcloud_ssh_key" "nova" {
  name       = "nova-deploy"
  public_key = file(var.ssh_public_key_path)
}

resource "hcloud_network" "nova" {
  name     = "nova-internal"
  ip_range = "10.0.0.0/16"
}

resource "hcloud_network_subnet" "nova" {
  network_id   = hcloud_network.nova.id
  type         = "cloud"
  network_zone = "eu-central"
  ip_range     = "10.0.1.0/24"
}

resource "hcloud_firewall" "scylladb" {
  name = "scylladb"
  rule {
    direction  = "in"
    protocol   = "tcp"
    port       = "9042"
    source_ips = ["10.0.0.0/16"]
  }
  rule {
    direction  = "in"
    protocol   = "tcp"
    port       = "7000-7001"
    source_ips = ["10.0.0.0/16"]
  }
  rule {
    direction  = "in"
    protocol   = "tcp"
    port       = "22"
    source_ips = ["0.0.0.0/0", "::/0"]
  }
}

resource "hcloud_firewall" "nats" {
  name = "nats"
  rule {
    direction  = "in"
    protocol   = "tcp"
    port       = "4222"
    source_ips = ["10.0.0.0/16"]
  }
  rule {
    direction  = "in"
    protocol   = "tcp"
    port       = "6222"
    source_ips = ["10.0.0.0/16"]
  }
  rule {
    direction  = "in"
    protocol   = "tcp"
    port       = "22"
    source_ips = ["0.0.0.0/0", "::/0"]
  }
}
