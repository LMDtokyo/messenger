package main

import (
	"os"
	"os/signal"
	"syscall"

	"github.com/novamsg/backend/pkg/logger"
)

func main() {
	log := logger.New("search")
	defer log.Sync()

	log.Info("search service starting")

	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
	<-sig

	log.Info("search service stopped")
}
