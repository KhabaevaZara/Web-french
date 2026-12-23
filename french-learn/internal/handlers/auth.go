package handlers

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"log"
	"net/http"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

// AuthMiddleware читает cookie session и кладёт user_id в context.
func AuthMiddleware(next http.Handler) http.Handler {
	return ht
